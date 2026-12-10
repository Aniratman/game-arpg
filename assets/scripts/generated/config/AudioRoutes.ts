export interface AudioCueKeyByTable {
    readonly "arpg.audio.AudioRoute": "sfx_chest_open_common" | "sfx_arpg_battle_start";
    readonly "idle.audio.AudioRoute": "sfx_idle_collect";
    readonly "match3.audio.AudioRoute": "sfx_match3_tiles_match";
}

export type AudioCueKey = AudioCueKeyByTable[keyof AudioCueKeyByTable];
