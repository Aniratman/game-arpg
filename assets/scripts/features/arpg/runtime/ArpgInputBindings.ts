import { KeyCode } from 'cc';

import type { CocosInputBindings } from '@framework/cocos';

export const ARPG_INPUT_BINDINGS: CocosInputBindings = {
    movement: {
        action: 'move',
        keys: {
            left: KeyCode.KEY_A,
            right: KeyCode.KEY_D,
            up: KeyCode.KEY_W,
            down: KeyCode.KEY_S,
        },
    },
    buttons: new Map([
        [KeyCode.SPACE, 'attack'],
        [KeyCode.KEY_J, 'attack'],
        [KeyCode.KEY_K, 'skill.primary'],
        [KeyCode.DIGIT_1, 'skill.secondary'],
        [KeyCode.DIGIT_2, 'skill.utility'],
    ]),
    touch: ({ x, y }) => (x < 0.5 ? 'movement' : { action: y > 0.72 ? 'skill.primary' : 'attack' }),
};
