import type { UiRouteKey } from '../ui/UiKeys';

import { ArpgUiScreenView } from './ArpgUiScreenView';
import type { ArpgScreenViewModel } from './ArpgUiScreenView';

import type { CocosUiPresenter } from '@framework/cocos';
import type { OperationResult } from '@framework/kernel';
import type { UiRoute } from '@framework/ui-flow';

export class ArpgUiController {
    public constructor(
        private readonly presenter: CocosUiPresenter,
        private readonly routes: ReadonlyMap<string, UiRoute>,
    ) {
        presenter.setScreenInitializer((_route, node, parameters) => {
            ArpgUiScreenView.render(node, readViewModel(parameters));
        });
    }

    public show(route: UiRouteKey, view: ArpgScreenViewModel): Promise<OperationResult<void>> {
        const definition = this.requireRoute(route);
        return this.presenter.showScreen(definition, {
            view,
        });
    }

    public async hide(route: UiRouteKey): Promise<void> {
        await this.presenter.hideScreen(this.requireRoute(route));
    }

    private requireRoute(key: UiRouteKey): UiRoute {
        const route = this.routes.get(key);
        if (route === undefined) {
            throw new Error(`Missing ARPG UI route: ${key}`);
        }
        return route;
    }
}

function readViewModel(parameters: Readonly<Record<string, unknown>>): ArpgScreenViewModel {
    const view = parameters.view;
    if (typeof view !== 'object' || view === null || !('kind' in view)) {
        throw new Error('ARPG screen parameters must include a typed view model');
    }
    return view as ArpgScreenViewModel;
}
