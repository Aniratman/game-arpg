import { director, Node } from 'cc';

import type { ProjectComposition } from '../../../project/ProjectComposition';
import type { ArpgGameRuntime } from '../application/ArpgGameRuntime';
import type { ArpgContent } from '../content/ArpgContent';
import type { RewardOption } from '../domain/loot/LootRoller';

import { ArpgUiController } from './ArpgUiController';
import { BattleSceneController } from './BattleSceneController';

export class ArpgGameController {
    private readonly ui: ArpgUiController;
    private battleNode: Node | null = null;
    private rewardOptions: readonly RewardOption[] = [];
    private selectionId = 0;

    public constructor(
        private readonly root: Node,
        private readonly composition: ProjectComposition,
        private readonly content: ArpgContent,
        private readonly runtime: ArpgGameRuntime,
    ) {
        this.ui = new ArpgUiController(composition.uiPresenter);
    }

    public async start(): Promise<void> {
        await this.runtime.start();
        await this.showMainMenu();
    }

    public dispose(): void {
        this.destroyBattle();
    }

    private async showMainMenu(): Promise<void> {
        await this.hideOverlays();
        await this.ui.show('MainMenu', {
            kind: 'panel',
            title: this.localize('ui.title', '余烬地牢'),
            subtitle: 'Roguelike ARPG · 微信小游戏垂直切片',
            lines: ['清理外墓地，击败地牢守望者。', '所有数值与内容均来自 Excel 配置。'],
            actions: [
                {
                    label: '开始挑战',
                    onClick: () => this.startBattle(),
                },
                {
                    label: '查看背包',
                    onClick: () => this.showInventory(),
                },
            ],
        });
    }

    private async startBattle(): Promise<void> {
        await this.hideOverlays();
        this.destroyBattle();

        const node = new Node('BattleSession');
        this.root.addChild(node);
        const battle = node.addComponent(BattleSceneController);
        battle.initialize(this.composition, this.content, this.runtime, {
            onVictory: () => {
                void this.handleVictory();
            },
            onDefeat: () => {
                void this.showSettlement(false);
            },
        });
        this.battleNode = node;
    }

    private async handleVictory(): Promise<void> {
        const floor = this.content.floors.get('floor-1');
        if (floor === undefined) {
            await this.showSettlement(true);
            return;
        }

        await this.runtime.recordFloorCleared(floor.id);
        const boss = this.content.enemies.get(floor.bossId);
        const lootTableId = boss?.lootTableId ?? '';
        if (!this.content.lootTables.has(lootTableId)) {
            await this.showSettlement(true);
            return;
        }

        this.selectionId += 1;
        const seed = this.composition.random.fork('arpg-loot').nextInt(1, 0x7fffffff);
        this.rewardOptions = this.runtime.offerRewards(
            `reward:${this.selectionId}`,
            lootTableId,
            seed,
        );
        await this.runtime.recordRewardOffered();

        await this.ui.show('RewardSelection', {
            kind: 'rewards',
            title: '选择一件战利品',
            subtitle: '奖励在确认后通过 RewardService 入账。',
            options: this.rewardOptions.map((option, index) => ({
                title: this.rewardName(option),
                detail: this.rewardDetail(option),
                onClick: () => this.chooseReward(index),
            })),
        });
    }

    private async chooseReward(index: number): Promise<void> {
        if (!(await this.runtime.chooseReward(index))) {
            return;
        }
        this.rewardOptions = [];
        await this.ui.hide('RewardSelection');
        await this.showSettlement(true);
    }

    private async showInventory(): Promise<void> {
        await this.ui.show('Inventory', {
            kind: 'panel',
            title: '背包与资产',
            subtitle: '唯一装备以实例保存，货币和遗物按容器堆叠。',
            lines: this.inventoryLines(),
            actions: [
                {
                    label: '返回',
                    onClick: async () => {
                        await this.ui.hide('Inventory');
                    },
                },
            ],
        });
    }

    private async showSettlement(victory: boolean): Promise<void> {
        await this.ui.hide('RewardSelection');
        await this.ui.show('Settlement', {
            kind: 'panel',
            title: victory ? '挑战完成' : '挑战失败',
            subtitle: victory ? '外墓地已清理。' : '调整走位与技能节奏后再次尝试。',
            lines: this.inventoryLines().slice(0, 5),
            actions: [
                {
                    label: '再次挑战',
                    onClick: () => {
                        director.loadScene('Boot');
                    },
                },
                {
                    label: '返回主菜单',
                    onClick: () => this.returnToMainMenu(),
                },
            ],
        });
    }

    private async returnToMainMenu(): Promise<void> {
        this.destroyBattle();
        await this.showMainMenu();
    }

    private inventoryLines(): readonly string[] {
        const lines: string[] = [];
        for (const definition of this.content.assetDefinitions.values()) {
            const code = Number(definition.assetCode);
            const container = this.content.assetContainers.get(definition.containerId);
            const policy =
                container === undefined
                    ? undefined
                    : this.content.assetPolicies.get(container.policyId);
            const stacked =
                container !== undefined && policy?.allowStacking === true
                    ? this.runtime.assets.count(container.id, definition.id)
                    : 0;
            const instances = this.runtime.assetQuery.getOwnedInstances(code).length;
            const amount = stacked + instances;
            if (amount > 0) {
                lines.push(`${this.assetName(definition.id, definition.displayName)} ×${amount}`);
            }
        }
        return lines.length === 0 ? ['尚未获得战利品。'] : lines;
    }

    private rewardName(option: RewardOption): string {
        const equipment = this.content.equipment.get(option.id);
        if (equipment !== undefined) {
            return equipment.name;
        }
        const relic = this.content.relics.get(option.id);
        if (relic !== undefined) {
            return relic.name;
        }
        return option.kind === 'gold' ? '金币' : option.id;
    }

    private rewardDetail(option: RewardOption): string {
        switch (option.kind) {
            case 'gold':
                return `获得 ${option.amount} 金币`;
            case 'equipment':
                return '唯一装备实例';
            case 'relic':
                return this.content.relics.get(option.id)?.description ?? '遗物';
        }
    }

    private assetName(id: string, fallback: string): string {
        return (
            this.content.equipment.get(id)?.name ?? this.content.relics.get(id)?.name ?? fallback
        );
    }

    private async hideOverlays(): Promise<void> {
        await Promise.all([
            this.ui.hide('MainMenu'),
            this.ui.hide('Inventory'),
            this.ui.hide('Settlement'),
            this.ui.hide('RewardSelection'),
        ]);
    }

    private destroyBattle(): void {
        if (this.battleNode !== null) {
            this.battleNode.removeFromParent();
            this.battleNode.destroy();
            this.battleNode = null;
        }
    }

    private localize(key: string, fallback: string): string {
        return this.content.localization.get(key) ?? fallback;
    }
}
