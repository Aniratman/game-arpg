import type { UiRouteKey } from './UiKeys';

export interface ArpgScreenState {
    readonly route: UiRouteKey;
    readonly visible: boolean;
}

export class ArpgUiPresenter {
    private readonly screens = new Map<UiRouteKey, ArpgScreenState>();

    public show(route: UiRouteKey): void {
        this.screens.set(route, {
            route,
            visible: true,
        });
    }

    public hide(route: UiRouteKey): void {
        const current = this.screens.get(route);
        if (current !== undefined) {
            this.screens.set(route, {
                route,
                visible: false,
            });
        }
    }

    public isVisible(route: UiRouteKey): boolean {
        return this.screens.get(route)?.visible ?? false;
    }
}
