export interface UiRouteKeyByTable {
    readonly "arpg.ui.UiRoute": "MainMenu" | "Battle" | "Inventory" | "Settlement" | "RewardSelection";
}

export type UiRouteKey = UiRouteKeyByTable[keyof UiRouteKeyByTable];
