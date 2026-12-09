import type {
    ArpgContent,
    AssetDefinitionConfig,
    LootTableConfig,
    QuestObjectiveConfig,
} from '../content/ArpgContent';
import { requireSystemText } from '../content/ContentRequirements';
import type { ArpgEventMap } from '../domain/ArpgEventMap';
import { LootRoller } from '../domain/loot/LootRoller';
import type { LootTableDefinition, RewardOption } from '../domain/loot/LootRoller';

import { ArpgAssetRewardApplier } from './ArpgAssetRewardApplier';
import { ArpgAssetRewardHandler } from './ArpgAssetRewardHandler';
import { ArpgConditionProvider } from './ArpgConditionProvider';
import { RewardSelectionSystem } from './RewardSelectionSystem';

import { GuideService } from '@framework/guide';
import type { GuidePresenter } from '@framework/guide';
import type { InputService } from '@framework/input';
import { DomainError } from '@framework/kernel';
import type { EventBus } from '@framework/kernel';
import { QuestService, QuestState } from '@framework/quest';
import type { QuestDefinition } from '@framework/quest';
import { RedDotService } from '@framework/reddot';
import type { RedDotAggregation, RedDotDefinition, RedDotMode } from '@framework/reddot';
import { RewardService } from '@framework/reward';
import { RuleService } from '@framework/rules';
import type { ComparisonOperator, ConditionDefinition } from '@framework/rules';
import {
    AssetCodeCodec,
    AssetCodeLayout,
    AssetContainerService,
    AssetDefinitionRegistry,
    AssetInstanceRepository,
    AssetPolicyRegistry,
    AssetQueryService,
} from '@framework/user-asset';

export interface ArpgGameRuntimeOptions {
    readonly content: ArpgContent;
    readonly input: InputService;
    readonly events: EventBus<ArpgEventMap>;
    readonly guidePresenter?: GuidePresenter;
}

/**
 * ARPG 会话级服务组合根。
 *
 * 用法：内容加载完成后创建一个实例，战斗和页面共享任务、奖励、资产与引导服务。
 * 注意：该类不依赖 Cocos 节点，便于在 Node 单元测试和不同表现层中复用。
 */
export class ArpgGameRuntime {
    public readonly assets: AssetContainerService;
    public readonly assetInstances: AssetInstanceRepository;
    public readonly assetQuery: AssetQueryService;
    public readonly rewards: RewardService;
    public readonly rewardSelection: RewardSelectionSystem;
    public readonly quests: QuestService;
    public readonly guide: GuideService;
    public readonly redDots: RedDotService;
    public readonly rules: RuleService;
    public readonly conditions = new ArpgConditionProvider();

    private readonly loot = new LootRoller();

    public constructor(private readonly options: ArpgGameRuntimeOptions) {
        const content = options.content;
        const codec = new AssetCodeCodec(AssetCodeLayout.Version1);
        const policies = new AssetPolicyRegistry(
            Array.from(content.assetContainers.values()).map((container) => {
                const policy = content.assetPolicies.get(container.policyId);
                if (policy === undefined) {
                    throw new DomainError(
                        `Missing asset policy: ${container.policyId}`,
                        'missing-asset-policy',
                    );
                }
                return {
                    key: container.id,
                    capacity: container.capacity,
                    allowStackable: policy.allowStacking,
                    allowUnique: policy.allowInstance,
                };
            }),
        );
        const definitions = new AssetDefinitionRegistry(
            Array.from(content.assetDefinitions.values()).map((definition) =>
                createAssetDefinition(definition, content, codec),
            ),
            codec,
        );
        this.assetInstances = new AssetInstanceRepository();
        this.assets = new AssetContainerService(definitions, this.assetInstances, policies);
        this.assetQuery = new AssetQueryService(definitions, this.assetInstances);

        const applier = new ArpgAssetRewardApplier(
            this.assets,
            definitions,
            this.assetInstances,
            Array.from(content.assetDefinitions.values()).map((definition) => {
                const policy = content.assetPolicies.get(
                    content.assetContainers.get(definition.containerId)?.policyId ?? '',
                );
                return {
                    key: definition.id,
                    containerKey: definition.containerId,
                    stackable: policy?.allowStacking ?? false,
                };
            }),
        );
        this.rewards = new RewardService([new ArpgAssetRewardHandler(applier)]);
        this.rewardSelection = new RewardSelectionSystem(this.rewards);
        this.rules = new RuleService(createConditionDefinitions(content));
        for (const provider of new Set(
            Array.from(content.conditions.values())
                .map((condition) => condition.provider)
                .filter((key) => key.length > 0),
        )) {
            this.rules.registerProvider(provider, () => this.conditions.getValue(provider));
        }
        this.redDots = new RedDotService(createRedDotDefinitions(content), {
            evaluate: (conditionKey) => this.rules.evaluate(conditionKey),
        });
        this.quests = new QuestService(createQuestDefinitions(content), this.rewards);
        this.quests.observeChanges(() => {
            this.refreshQuestConditions();
        });
        this.refreshQuestConditions();
        const guides = Array.from(content.guides.values()).sort(
            (left, right) => left.order - right.order,
        );
        const guideByStep = new Map(guides.map((entry) => [entry.stepId, entry]));
        this.guide = new GuideService({
            steps: guides.map((entry) => entry.stepId),
            input: options.input,
            shouldBlockGameplay: (stepId) => guideByStep.get(stepId)?.blockGameplay ?? true,
            allowedActions: (id) => ['move', guideByStep.get(id)?.targetKey ?? ''].filter(Boolean),
            ...(options.guidePresenter === undefined
                ? {}
                : {
                      presenter: options.guidePresenter,
                  }),
        });
    }

    public async start(): Promise<void> {
        for (const questId of this.options.content.quests.keys()) {
            await this.quests.activate(questId);
        }
        if (this.options.content.guides.size > 0) {
            await this.guide.start();
        }
    }

    public async recordEnemyDefeated(enemyId: string): Promise<void> {
        this.options.events.emit('enemy:defeated', {
            enemyId,
        });
        const isGuideBoss = Array.from(this.options.content.guides.values()).some(
            (entry) => entry.stepId === 'boss' && entry.targetKey === enemyId,
        );
        const initialFloor = this.options.content.floors.get(
            requireSystemText(this.options.content.system, 'system.initial-floor'),
        );
        if (isGuideBoss || enemyId === initialFloor?.bossId) {
            this.setRedDotCount('reddot.boss', 0);
            await this.advanceGuide('boss');
        }
    }

    public async recordFloorCleared(floorId: string): Promise<void> {
        this.conditions.set('boss.unlocked', true);
        this.rules.refresh();
        this.options.events.emit('dungeon:floor-cleared', {
            floorId,
        });
    }

    public async recordMoved(): Promise<void> {
        await this.advanceGuide('move');
    }

    public async recordAttacked(): Promise<void> {
        await this.advanceGuide('attack');
    }

    public async recordPrimarySkill(): Promise<void> {
        await this.advanceGuide('skill');
    }

    public async recordRewardOffered(): Promise<void> {
        await this.advanceGuide('loot');
    }

    public recordEquipmentEquipped(equipmentId: string): void {
        this.options.events.emit('equipment:equipped', {
            equipmentId,
        });
    }

    public offerRewards(
        selectionId: string,
        lootTableId: string,
        seed: number,
    ): readonly RewardOption[] {
        const table = this.options.content.lootTables.get(lootTableId);
        if (table === undefined) {
            throw new DomainError(`Missing loot table: ${lootTableId}`, 'missing-loot-table');
        }
        const options = this.loot.roll(seed, createLootDefinition(table));
        this.rewardSelection.present(selectionId, options);
        this.conditions.set('reward.available', true);
        this.rules.refresh();
        this.setRedDotCount('reddot.rewards', 1);
        return options;
    }

    public async chooseReward(index: number): Promise<boolean> {
        const option = this.rewardSelection.currentOptions[index];
        const chosen = await this.rewardSelection.choose(index);
        if (chosen) {
            this.conditions.set('reward.available', false);
            this.conditions.set('inventory.has-new', true);
            this.rules.refresh();
            this.setRedDotCount('reddot.rewards', 0);
            if (option?.kind === 'equipment') {
                this.recordEquipmentEquipped(option.id);
            }
        }
        return chosen;
    }

    private setRedDotCount(id: string, count: number): void {
        if (this.redDots.get(id) !== null) {
            this.redDots.setCount(id, count);
        }
    }

    private refreshQuestConditions(): void {
        const claimable = Array.from(this.options.content.quests.keys()).some(
            (questId) => this.quests.getState(questId) === QuestState.Completed,
        );
        this.conditions.set('quest.claimable', claimable);
        this.rules.refresh();
    }

    private async advanceGuide(stepId: string): Promise<void> {
        if (this.guide.currentStep === stepId) {
            await this.guide.advance(stepId);
        }
    }
}

function createAssetDefinition(
    definition: AssetDefinitionConfig,
    content: ArpgContent,
    codec: AssetCodeCodec,
) {
    const container = content.assetContainers.get(definition.containerId);
    const policy =
        container === undefined ? undefined : content.assetPolicies.get(container.policyId);
    const code = Number(definition.assetCode);
    if (!codec.validate(code) || container === undefined || policy === undefined) {
        throw new DomainError(
            `Invalid asset definition: ${definition.id}`,
            'invalid-asset-definition',
        );
    }
    return {
        key: definition.id,
        code,
        domain: definition.domain,
        kind: definition.kind,
        stackable: policy.allowStacking,
    };
}

function createQuestDefinitions(content: ArpgContent): Readonly<Record<string, QuestDefinition>> {
    const objectivesByQuest = new Map<string, readonly QuestObjectiveConfig[]>();
    for (const objective of Array.from(content.questObjectives.values()).sort(
        (left, right) => left.order - right.order,
    )) {
        const objectives = objectivesByQuest.get(objective.questId) ?? [];
        objectivesByQuest.set(objective.questId, [...objectives, objective]);
    }

    const definitions: Record<string, QuestDefinition> = {};
    for (const quest of content.quests.values()) {
        const reward = content.rewards.get(quest.rewardId);
        definitions[quest.id] = {
            objectives: (objectivesByQuest.get(quest.id) ?? []).map((objective) => ({
                id: objective.id,
                event: objective.event,
                count: Math.max(1, objective.count),
                ...(objective.target.length === 0 ? {} : { target: objective.target }),
            })),
            ...(quest.dependsOn.length === 0 ? {} : { dependsOn: quest.dependsOn }),
            autoComplete: quest.autoComplete,
            ...(reward === undefined
                ? {}
                : {
                      rewards: [
                          {
                              kind: 'asset',
                              id: reward.assetId,
                              amount: reward.amount,
                          },
                      ],
                  }),
        };
    }
    return definitions;
}

function createRedDotDefinitions(content: ArpgContent): readonly RedDotDefinition[] {
    return Array.from(content.redDots.values()).map((entry) => ({
        id: entry.id,
        parentId: entry.parentId.length === 0 ? null : entry.parentId,
        mode: parseRedDotMode(entry.mode),
        aggregation: parseRedDotAggregation(entry.aggregation),
        ...(entry.conditionKey.length === 0 ? {} : { conditionKey: entry.conditionKey }),
        visibleByDefault: entry.visibleByDefault,
        priority: entry.priority,
    }));
}

function createConditionDefinitions(
    content: ArpgContent,
): Readonly<Record<string, ConditionDefinition>> {
    const definitions: Record<string, ConditionDefinition> = {};
    for (const condition of content.conditions.values()) {
        switch (condition.type) {
            case 'compare':
                definitions[condition.id] = {
                    type: 'compare',
                    provider: condition.provider,
                    operator: parseComparisonOperator(condition.operator),
                    value: parseConditionValue(condition.value),
                };
                break;
            case 'collection':
                definitions[condition.id] = {
                    type: 'collection',
                    provider: condition.provider,
                    operator: parseComparisonOperator(condition.operator),
                    value: parseConditionValue(condition.value),
                };
                break;
            case 'all':
                definitions[condition.id] = {
                    type: 'all',
                    conditions: condition.conditions,
                };
                break;
            case 'any':
                definitions[condition.id] = {
                    type: 'any',
                    conditions: condition.conditions,
                };
                break;
            case 'not':
                definitions[condition.id] = {
                    type: 'not',
                    condition: condition.condition,
                };
                break;
            case 'event':
                definitions[condition.id] = {
                    type: 'event',
                    event: condition.event,
                    count: Math.max(1, condition.count),
                };
                break;
            default:
                throw new DomainError(
                    `Invalid condition type: ${condition.type}`,
                    'invalid-condition-type',
                );
        }
    }
    return definitions;
}

function parseComparisonOperator(value: string): ComparisonOperator {
    if (
        value === 'eq' ||
        value === 'neq' ||
        value === 'gt' ||
        value === 'gte' ||
        value === 'lt' ||
        value === 'lte'
    ) {
        return value;
    }
    throw new DomainError(`Invalid condition operator: ${value}`, 'invalid-condition-operator');
}

function parseConditionValue(value: string): unknown {
    if (value === 'true') {
        return true;
    }
    if (value === 'false') {
        return false;
    }

    const number = Number(value);
    return Number.isFinite(number) && value.trim().length > 0 ? number : value;
}

function parseRedDotMode(value: string): RedDotMode {
    if (value === 'dot' || value === 'count' || value === 'new') {
        return value;
    }
    throw new DomainError(`Invalid red-dot mode: ${value}`, 'invalid-red-dot-mode');
}

function parseRedDotAggregation(value: string): RedDotAggregation {
    if (value === 'any' || value === 'sum' || value === 'max') {
        return value;
    }
    throw new DomainError(`Invalid red-dot aggregation: ${value}`, 'invalid-red-dot-aggregation');
}

function createLootDefinition(table: LootTableConfig): LootTableDefinition {
    return {
        id: table.id,
        goldMin: table.goldMin,
        goldMax: table.goldMax,
        equipmentChance: table.equipmentChance,
        relicChance: table.relicChance,
        equipmentPool: table.equipmentPool,
        relicPool: table.relicPool,
    };
}
