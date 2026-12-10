import { isValid, Node } from 'cc';

import type { AudioCueKeyByTable } from '../../../generated/config/AudioRoutes';
import type { ArpgGameRuntime } from '../application/ArpgGameRuntime';
import type { ArpgContent } from '../content/ArpgContent';
import type { RewardOption } from '../domain/loot/LootRoller';

import { ArpgUiController } from './ArpgUiController';
import { BattleSceneController } from './BattleSceneController';
import type { BattleSceneServices } from './BattleSceneController';

import type { CocosUiPresenter } from '@framework/cocos';
import type { OperationResult } from '@framework/kernel';

export interface ArpgGameServices extends BattleSceneServices {
    readonly uiPresenter: CocosUiPresenter;
    loadRunBundles(): Promise<OperationResult<void>>;
    playCue(cueId: AudioCueKeyByTable['arpg.audio.AudioRoute']): void;
}

export class ArpgGameController {
    private readonly ui: ArpgUiController;
    private battleNode: Node | null = null;
    private rewardOptions: readonly RewardOption[] = [];
    private selectionId = 0;
    private startingBattle = false;
    private disposed = false;

    public constructor(
        private readonly root: Node,
        private readonly services: ArpgGameServices,
        private readonly content: ArpgContent,
        private readonly runtime: ArpgGameRuntime,
    ) {
        this.ui = new ArpgUiController(services.uiPresenter, content.uiRoutes);
    }

    public async start(): Promise<void> {
        await this.runtime.start();
        await this.showMainMenu();
    }

    public dispose(): void {
        this.disposed = true;
        this.destroyBattle();
    }

    private async showMainMenu(): Promise<void> {
        await this.hideOverlays();
        await this.ui.show('MainMenu', {
            kind: 'panel',
            title: this.localize('ui.title'),
            subtitle: this.localize('menu.subtitle'),
            lines: [this.localize('menu.line.move'), this.localize('menu.line.data')],
            actions: [
                {
                    label: this.localize('ui.start'),
                    onClick: () => this.startBattle(),
                },
                {
                    label: this.localize('menu.inventory'),
                    onClick: () => this.showInventory(),
                },
            ],
        });
    }

    private async startBattle(): Promise<void> {
        if (this.disposed || this.startingBattle) {
            return;
        }
        this.startingBattle = true;
        try {
            const loaded = await this.services.loadRunBundles();
            if (this.disposed) {
                return;
            }
            if (!loaded.ok) {
                console.error('[Framework] Battle preload failed', loaded.error);
                return;
            }
            await this.hideOverlays();
            if (!this.disposed) {
                this.createBattle();
                this.services.playCue('sfx_arpg_battle_start');
            }
        } catch (error: unknown) {
            if (!this.disposed) {
                console.error('[Framework] Could not start battle', error);
            }
        } finally {
            this.startingBattle = false;
        }
    }

    private createBattle(): void {
        this.destroyBattle();
        this.rewardOptions = [];

        const node = new Node('BattleSession');
        this.root.addChild(node);
        const battle = node.addComponent(BattleSceneController);
        try {
            battle.initialize(this.services, this.content, this.runtime, {
                onVictory: () => {
                    void this.handleVictory();
                },
                onDefeat: () => {
                    void this.showSettlement(false);
                },
            });
            this.battleNode = node;
        } catch (error: unknown) {
            node.destroy();
            throw error;
        }
    }

    private async handleVictory(): Promise<void> {
        const floor = this.content.floors.get(this.content.system['system.initial-floor']);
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
        const seed = this.services.random.fork('arpg-loot').nextInt(1, 0x7fffffff);
        this.rewardOptions = this.runtime.offerRewards(
            `reward:${this.selectionId}`,
            lootTableId,
            seed,
        );
        await this.runtime.recordRewardOffered();

        await this.ui.show('RewardSelection', {
            kind: 'rewards',
            title: this.localize('reward.title'),
            subtitle: this.localize('reward.subtitle'),
            options: this.rewardOptions.map((option, index) => ({
                title: this.rewardName(option),
                detail: this.rewardDetail(option),
                actionLabel: `${this.localize('reward.select')} ${index + 1}`,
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
            title: this.localize('inventory.title'),
            subtitle: this.localize('inventory.subtitle'),
            lines: this.inventoryLines(),
            actions: [
                {
                    label: this.localize('inventory.back'),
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
            title: victory
                ? this.localize('settlement.victory')
                : this.localize('settlement.defeat'),
            subtitle: victory
                ? this.localize('settlement.victory-subtitle')
                : this.localize('settlement.defeat-subtitle'),
            lines: this.inventoryLines().slice(0, 5),
            actions: [
                {
                    label: this.localize('settlement.retry'),
                    onClick: () => this.startBattle(),
                },
                {
                    label: this.localize('settlement.main-menu'),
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
        return lines.length === 0 ? [this.localize('inventory.empty')] : lines;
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
        return option.kind === 'gold'
            ? this.localize('reward.gold')
            : this.localize('reward.option-fallback');
    }

    private rewardDetail(option: RewardOption): string {
        switch (option.kind) {
            case 'gold':
                return `${this.localize('reward.gold')} ${option.amount}`;
            case 'equipment':
                return this.localize('reward.unique-equipment');
            case 'relic':
                return (
                    this.content.relics.get(option.id)?.description ??
                    this.localize('reward.option-fallback')
                );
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
        const node = this.battleNode;
        this.battleNode = null;
        if (node !== null && isValid(node, true)) {
            node.getComponent(BattleSceneController)?.dispose();
            node.removeFromParent();
            node.destroy();
        }
    }

    private localize(key: string): string {
        return this.services.localization.translateRequired(key);
    }
}
