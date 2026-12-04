import { AudioSource, Node } from 'cc';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CocosAudioBackend } from '../../../assets/scripts/framework/adapters/cocos/CocosAudioBackend';

type ClipCallback = (error: Error | null, clip?: object) => void;

const engine = vi.hoisted(() => ({
    sources: [] as {
        clip: object | null;
        volume: number;
        play: () => void;
        stop: () => void;
    }[],
    requests: new Map<string, ClipCallback>(),
}));

vi.mock('cc', () => ({
    AudioClip: class {},
    AudioSource: class {
        public static readonly EventType = { ENDED: 'ended' };
        public clip: object | null = null;
        public volume = 1;
        public play = vi.fn();
        public pause = vi.fn();
        public stop = vi.fn();
    },
    Node: class {
        public readonly children: Node[] = [];
        private readonly events = new Map<string, () => void>();

        public addChild(node: Node): void {
            this.children.push(node);
        }

        public addComponent(Type: new () => (typeof engine.sources)[number]): object {
            const source = new Type();
            engine.sources.push(source);
            return source;
        }

        public once(event: string, listener: () => void): void {
            this.events.set(event, listener);
        }

        public off(event: string, listener: () => void): void {
            if (this.events.get(event) === listener) {
                this.events.delete(event);
            }
        }

        public emit(event: string): void {
            const listener = this.events.get(event);
            this.events.delete(event);
            listener?.();
        }
    },
    resources: {
        load: (path: string, _type: unknown, callback: ClipCallback) => {
            engine.requests.set(path, callback);
        },
    },
}));

function finishClipLoad(cueId: string, error: Error | null = null): void {
    const path = `audio/${cueId}`;
    const callback = engine.requests.get(path);
    engine.requests.delete(path);
    callback?.(error, error === null ? { name: cueId } : undefined);
}

beforeEach(() => {
    engine.sources.length = 0;
    engine.requests.clear();
});

describe('CocosAudioBackend', () => {
    it('reserves a slot before loading and frees it if loading fails', async () => {
        const backend = new CocosAudioBackend(new Node(), 'audio', 1);
        const first = backend.play('first', 0.5);
        const second = backend.play('second', 0.5);
        finishClipLoad('first', new Error('missing cue'));
        finishClipLoad('second');

        await expect(first).resolves.toMatchObject({ ok: false });
        await expect(second).resolves.toMatchObject({
            ok: false,
            error: { code: 'audio-pool-full' },
        });
        const retried = backend.play('second', 0.5);
        finishClipLoad('second');
        await expect(retried).resolves.toMatchObject({ ok: true });
    });

    it('reuses naturally completed slots and ignores old playback handles', async () => {
        const parent = new Node();
        const backend = new CocosAudioBackend(parent, 'audio', 1);
        const first = backend.play('first', 0.5);
        finishClipLoad('first');
        const firstResult = await first;
        if (!firstResult.ok) {
            throw firstResult.error;
        }
        parent.children[0]?.emit(AudioSource.EventType.ENDED);
        await expect(firstResult.value.finished).resolves.toBeUndefined();

        const second = backend.play('second', 0.75);
        finishClipLoad('second');
        await expect(second).resolves.toMatchObject({ ok: true });
        const source = engine.sources[0];
        firstResult.value.stop();
        firstResult.value.setVolume(0.25);
        expect(source?.clip).toEqual({ name: 'second' });
        expect(source?.volume).toBe(0.75);
        expect(source?.stop).not.toHaveBeenCalled();
    });

    it('ignores stopped handles after their slot is reused', async () => {
        const backend = new CocosAudioBackend(new Node(), 'audio', 1);
        const first = backend.play('first', 0.5);
        finishClipLoad('first');
        const firstResult = await first;
        if (!firstResult.ok) {
            throw firstResult.error;
        }
        firstResult.value.stop();

        const second = backend.play('second', 0.75);
        finishClipLoad('second');
        await expect(second).resolves.toMatchObject({ ok: true });
        const source = engine.sources[0];
        firstResult.value.stop();
        firstResult.value.setVolume(0.25);
        expect(source?.clip).toEqual({ name: 'second' });
        expect(source?.volume).toBe(0.75);
        expect(source?.stop).toHaveBeenCalledOnce();
    });

    it('waits for resume before playing a clip that loads during a pause', async () => {
        const backend = new CocosAudioBackend(new Node(), 'audio', 1);
        const playback = backend.play('first', 0.5);
        backend.pauseAll();
        finishClipLoad('first');
        await expect(playback).resolves.toMatchObject({ ok: true });

        expect(engine.sources[0]?.play).not.toHaveBeenCalled();
        backend.resumeAll();
        backend.resumeAll();
        expect(engine.sources[0]?.play).toHaveBeenCalledOnce();
    });
});
