import type { UiRoute } from '@framework/ui-flow';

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
            prefab: 'prefabs/screens/MainMenu',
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
            prefab: 'prefabs/screens/Inventory',
            allowDuplicate: false,
        },
    ],
    [
        'Settlement',
        {
            key: 'Settlement',
            bundle: 'arpg-ui',
            prefab: 'prefabs/screens/Settlement',
            allowDuplicate: false,
        },
    ],
    [
        'RewardSelection',
        {
            key: 'RewardSelection',
            bundle: 'arpg-ui',
            prefab: 'prefabs/screens/RewardSelection',
            allowDuplicate: false,
        },
    ],
]);
