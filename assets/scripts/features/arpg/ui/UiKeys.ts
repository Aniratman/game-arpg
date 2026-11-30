import type { UiRoute } from '../../../framework/modules/ui-flow';

export const UiRouteKeys = [
    'MainMenu',
    'Battle',
    'Inventory',
    'Settlement',
    'RewardSelection',
] as const;

export type UiRouteKey = (typeof UiRouteKeys)[number];

export const ArpgUiRoutes: ReadonlyMap<string, UiRoute> = new Map([
    [
        'MainMenu',
        {
            key: 'MainMenu',
            bundle: 'arpg-ui',
            prefab: 'screens/MainMenu',
            allowDuplicate: false,
        },
    ],
    [
        'Battle',
        {
            key: 'Battle',
            bundle: 'arpg-world',
            prefab: 'scenes/battle',
            allowDuplicate: false,
        },
    ],
    [
        'Inventory',
        {
            key: 'Inventory',
            bundle: 'arpg-ui',
            prefab: 'screens/Inventory',
            allowDuplicate: false,
        },
    ],
    [
        'Settlement',
        {
            key: 'Settlement',
            bundle: 'arpg-ui',
            prefab: 'screens/Settlement',
            allowDuplicate: false,
        },
    ],
    [
        'RewardSelection',
        {
            key: 'RewardSelection',
            bundle: 'arpg-ui',
            prefab: 'screens/RewardSelection',
            allowDuplicate: false,
        },
    ],
]);
