import { _decorator, Color, Component } from 'cc';
import type { Label } from 'cc';

import { addSceneButton, addSceneLabel } from '../../../project/SceneControls';
import { IdleWorkshopComposition } from '../composition/IdleWorkshopComposition';
import type { IdleWorkshop } from '../domain/IdleWorkshop';

const { ccclass } = _decorator;

@ccclass('IdleWorkshopController')
export class IdleWorkshopController extends Component {
    private readonly composition = new IdleWorkshopComposition();
    private workshop?: IdleWorkshop;
    private heading?: Label;
    private details?: Label;
    private collect?: Label;
    private upgrade?: Label;
    private status?: Label;
    private destroyed = false;

    protected override start(): void {
        this.heading = addSceneLabel(this.node, 'IDLE WORKSHOP', 0, 234, 49);
        this.status = addSceneLabel(this.node, 'Loading…', 0, -190, 22, new Color(180, 194, 215));
        void this.initialize().catch((error: unknown) => {
            if (!this.destroyed && this.status !== undefined) {
                this.status.string = 'Could not load workshop';
                console.error('[IdleWorkshop]', error);
            }
        });
    }

    protected override onDestroy(): void {
        this.destroyed = true;
        this.composition.dispose();
    }

    private async initialize(): Promise<void> {
        const workshop = await this.composition.start(this.node);
        if (this.destroyed || workshop === undefined) {
            return;
        }
        this.workshop = workshop;
        this.details = addSceneLabel(this.node, '', 0, 130, 25, new Color(180, 194, 215));
        this.collect = addSceneButton(
            this.node,
            'Collect',
            'COLLECT',
            0,
            0,
            338,
            new Color(118, 208, 177),
            () => this.takeAction('claim'),
        );
        this.upgrade = addSceneButton(
            this.node,
            'Upgrade',
            'UPGRADE',
            0,
            -82,
            338,
            new Color(240, 181, 106),
            () => this.takeAction('upgrade'),
        );
        this.render();
        this.save();
        this.schedule(this.tick, 1);
    }

    private readonly tick = (): void => {
        if (!this.composition.isPaused() && this.workshop?.advance(Date.now()) === true) {
            this.render();
            this.save();
        }
    };

    private takeAction(action: 'claim' | 'upgrade'): void {
        if (this.workshop === undefined || this.composition.isPaused()) {
            return;
        }
        const now = Date.now();
        const changed = this.workshop.advance(now);
        const applied = this.workshop[action](now);
        if (applied && action === 'claim') {
            this.composition.playCue('sfx_idle_collect');
        }
        if (applied || changed) {
            this.render();
            this.save();
        }
    }

    private render(): void {
        const { workshop, heading, details, collect, upgrade } = this;
        if (!workshop || !heading || !details || !collect || !upgrade) {
            return;
        }
        const { level, credits, pending } = workshop.snapshot;
        const cost = workshop.upgradeCost;
        heading.string = `IDLE WORKSHOP  ·  LEVEL ${level}`;
        details.string = `CREDITS  ${credits}    |    OUTPUT  ${workshop.rules.unitsPerCycle * level} / ${workshop.rules.cycleSeconds}s`;
        collect.string = `COLLECT  ${pending}`;
        upgrade.string = cost === undefined ? 'MAX LEVEL' : `UPGRADE  ${cost} CREDITS`;
    }

    private save(): void {
        const value = this.workshop?.snapshot;
        if (value === undefined) {
            return;
        }
        void this.composition.save(value).then((result) => {
            if (!this.destroyed && this.status !== undefined) {
                this.status.string = result.ok ? '' : 'Could not save workshop';
            }
        });
    }
}
