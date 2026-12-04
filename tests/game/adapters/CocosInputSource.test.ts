import { KeyCode } from 'cc';
import { describe, expect, it, vi } from 'vitest';

import { CocosInputSource } from '@framework/cocos';
import { InputService } from '@framework/input';

const { listeners } = vi.hoisted(() => ({
    listeners: new Map<string, (event: { keyCode: number }) => void>(),
}));

vi.mock('cc', () => ({
    KeyCode: { SPACE: 32, KEY_J: 74, KEY_K: 75, DIGIT_1: 49, DIGIT_2: 50 },
    Input: {
        EventType: {
            KEY_DOWN: 'down',
            KEY_UP: 'up',
            TOUCH_START: 'touch-start',
            TOUCH_MOVE: 'touch-move',
            TOUCH_END: 'touch-end',
            TOUCH_CANCEL: 'touch-cancel',
        },
    },
    input: {
        on: (name: string, listener: (event: { keyCode: number }) => void) => {
            listeners.set(name, listener);
        },
        off: (name: string) => {
            listeners.delete(name);
        },
    },
}));

describe('CocosInputSource', () => {
    it('uses the project action bindings and combines keys mapped to the same action', () => {
        const input = new InputService();
        const source = new CocosInputSource(input, {
            buttons: new Map([
                [KeyCode.KEY_J, 'confirm'],
                [KeyCode.KEY_K, 'confirm'],
            ]),
        });
        const listener = source.start();
        try {
            listeners.get('down')?.({ keyCode: KeyCode.KEY_J });
            listeners.get('down')?.({ keyCode: KeyCode.KEY_K });
            listeners.get('up')?.({ keyCode: KeyCode.KEY_J });

            expect(input.getSnapshot().get('confirm', false)).toBe(true);
            expect(input.getSnapshot().actions.has('attack')).toBe(false);
        } finally {
            listener.dispose();
        }
        expect(input.getSnapshot().get('confirm', true)).toBe(false);
    });
});
