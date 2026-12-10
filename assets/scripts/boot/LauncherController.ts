import { _decorator, Color, Component, director } from 'cc';
import type { Label } from 'cc';

import { addSceneButton, addSceneLabel } from '../project/SceneControls';

const { ccclass } = _decorator;

const choices = [
    { scene: 'Arpg', title: 'ARPG', color: new Color(240, 181, 106) },
    { scene: 'Match3', title: 'MATCH 3', color: new Color(118, 208, 177) },
    { scene: 'IdleWorkshop', title: 'IDLE WORKSHOP', color: new Color(164, 183, 248) },
] as const;

@ccclass('LauncherController')
export class LauncherController extends Component {
    private status?: Label;
    private loading = false;

    protected override start(): void {
        addSceneLabel(this.node, 'FRAMEWORK DEMOS', 0, 246, 49);
        addSceneLabel(this.node, 'Choose a game', 0, 184, 25, new Color(180, 194, 215));
        choices.forEach(({ scene, title, color }, index) => {
            addSceneButton(this.node, 'Open' + scene, title, 0, 102 - index * 83, 376, color, () =>
                this.open(scene),
            );
        });
        this.status = addSceneLabel(this.node, '', 0, -164, 22, new Color(180, 194, 215));
    }

    private open(scene: (typeof choices)[number]['scene']): void {
        const status = this.status;
        if (this.loading || status === undefined) {
            return;
        }
        this.loading = true;
        status.string = 'Loading…';

        const fail = (): void => {
            if (this.isValid) {
                this.loading = false;
                status.string = 'Could not open the game. Try again.';
            }
        };
        if (
            !director.loadScene(scene, (error) => {
                if (error) {
                    fail();
                }
            })
        ) {
            fail();
        }
    }
}
