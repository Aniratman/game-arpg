import { AudioSource, Node } from 'cc';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CocosAudioBackend } from '../../../assets/scripts/framework/adapters/cocos/CocosAudioBackend';
import { CocosBundleLoader } from '../../../assets/scripts/framework/adapters/cocos/CocosBundleLoader';

type ClipCallback = (error: Error | null, clip?: object) => void;

const engine = vi.hoisted(() => ({
    bundle: null as object | null,
    sources: [] as {
        clip: object | null;
        volume: number;
        play: () => void;
        stop: () => void;
    }[],
    requests: new Map<string, ClipCallback>(),
    loads: vi.fn(),
    acquire: vi.fn(),
    release: vi.fn(),
    addRef: vi.fn(),
    decRef: vi.fn(),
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
        public isValid = true;
        public destroy = vi.fn(() => {
            this.isValid = false;
        });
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
            if (!this.isValid) {
                throw new Error('Audio node has already been destroyed');
            }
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
    isValid: (node: { isValid: boolean }) => node.isValid,
    assetManager: {
        getBundle: () => engine.bundle,
        loadBundle: (_name: string, callback: (error: null, bundle: object) => void) => {
            engine.acquire(_name);
            engine.bundle = { name: _name, load: loadClip, releaseAll: engine.release };
            callback(null, engine.bundle);
        },
        removeBundle: () => {
            engine.bundle = null;
        },
    },
    path: { basename: (name: string) => name },
}));

function loadClip(path: string, _type: unknown, callback: ClipCallback): void {
    engine.loads(path);
    engine.requests.set(path, callback);
}

async function finishClipLoad(cueId: string, error: Error | null = null): Promise<void> {
    await vi.waitFor(() => expect(engine.requests.has(`audio/${cueId}`)).toBe(true));
    const path = `audio/${cueId}`;
    const callback = engine.requests.get(path);
    engine.requests.delete(path);
    callback?.(
        error,
        error === null ? { name: cueId, addRef: engine.addRef, decRef: engine.decRef } : undefined,
    );
}

beforeEach(() => {
    engine.bundle = null;
    engine.sources.length = 0;
    engine.requests.clear();
    engine.loads.mockClear();
    engine.acquire.mockClear();
    engine.release.mockClear();
    engine.addRef.mockClear();
    engine.decRef.mockClear();
});

describe('CocosAudioBackend', () => {
    it('releases a playing clip when Creator destroys its node before the scene owner', async () => {
        const root = new Node();
        const backend = new CocosAudioBackend(root, new CocosBundleLoader(), 'sound', 'audio', 1);
        const started = backend.play('cue', 1);
        await finishClipLoad('cue');
        const playback = await started;
        if (!playback.ok) {
            throw playback.error;
        }

        root.children[0]?.destroy();
        expect(() => backend.dispose()).not.toThrow();
        await expect(playback.value.finished).resolves.toBeUndefined();
        expect(engine.decRef).toHaveBeenCalledOnce();
    });
    it('loads the configured bundle path for a cue and rejects an unknown cue', async () => {
        const backend = new CocosAudioBackend(
            new Node(),
            new CocosBundleLoader(),
            new Map([['chest', { bundle: 'arpg-common', path: 'audio/open' }]]),
        );
        await expect(backend.play('unknown', 1)).resolves.toMatchObject({
            ok: false,
            error: { code: 'audio-cue-not-found' },
        });
        const playing = backend.play('chest', 1);
        await finishClipLoad('open');
        await expect(playing).resolves.toMatchObject({ ok: true });
        expect(engine.acquire).toHaveBeenCalledExactlyOnceWith('arpg-common');
        backend.dispose();
    });

    it('shares clip loading, retains once, and releases its clips and playback on disposal', async () => {
        const backend = new CocosAudioBackend(
            new Node(),
            new CocosBundleLoader(),
            'arpg-common',
            'audio',
            2,
        );
        const first = backend.play('same', 1);
        const second = backend.play('same', 1);
        await finishClipLoad('same');
        expect(engine.loads).toHaveBeenCalledTimes(1);
        expect(engine.acquire).toHaveBeenCalledWith('arpg-common');
        const results = await Promise.all([first, second]);
        expect(engine.addRef).toHaveBeenCalledTimes(1);
        backend.dispose();
        backend.dispose();
        expect(engine.decRef).toHaveBeenCalledTimes(1);
        expect(engine.release).toHaveBeenCalledOnce();
        for (const result of results) {
            if (!result.ok) {
                throw result.error;
            }
            await expect(result.value.finished).resolves.toBeUndefined();
        }
    });

    it('does not cache or play a clip arriving after disposal', async () => {
        const backend = new CocosAudioBackend(
            new Node(),
            new CocosBundleLoader(),
            'arpg-common',
            'audio',
            1,
        );
        const play = backend.play('late', 1);
        await vi.waitFor(() => expect(engine.requests.has('audio/late')).toBe(true));
        backend.dispose();
        await finishClipLoad('late');
        await expect(play).resolves.toMatchObject({
            ok: false,
            error: { code: 'audio-backend-disposed' },
        });
        expect(engine.addRef).not.toHaveBeenCalled();
        expect(engine.release).toHaveBeenCalledOnce();
        expect(engine.sources[0]?.play).not.toHaveBeenCalled();
    });
    it('reserves a slot before loading and frees it if loading fails', async () => {
        const backend = new CocosAudioBackend(
            new Node(),
            new CocosBundleLoader(),
            'arpg-common',
            'audio',
            1,
        );
        const first = backend.play('first', 0.5);
        const second = backend.play('second', 0.5);
        await finishClipLoad('first', new Error('missing cue'));

        await expect(first).resolves.toMatchObject({ ok: false });
        await expect(second).resolves.toMatchObject({
            ok: false,
            error: { code: 'audio-pool-full' },
        });
        const retried = backend.play('second', 0.5);
        await finishClipLoad('second');
        await expect(retried).resolves.toMatchObject({ ok: true });
    });

    it('reuses naturally completed slots and ignores old playback handles', async () => {
        const parent = new Node();
        const backend = new CocosAudioBackend(
            parent,
            new CocosBundleLoader(),
            'arpg-common',
            'audio',
            1,
        );
        const first = backend.play('first', 0.5);
        await finishClipLoad('first');
        const firstResult = await first;
        if (!firstResult.ok) {
            throw firstResult.error;
        }
        parent.children[0]?.emit(AudioSource.EventType.ENDED);
        await expect(firstResult.value.finished).resolves.toBeUndefined();

        const second = backend.play('second', 0.75);
        await finishClipLoad('second');
        await expect(second).resolves.toMatchObject({ ok: true });
        const source = engine.sources[0];
        firstResult.value.stop();
        firstResult.value.setVolume(0.25);
        expect(source?.clip).toMatchObject({ name: 'second' });
        expect(source?.volume).toBe(0.75);
        expect(source?.stop).not.toHaveBeenCalled();
    });

    it('ignores stopped handles after their slot is reused', async () => {
        const backend = new CocosAudioBackend(
            new Node(),
            new CocosBundleLoader(),
            'arpg-common',
            'audio',
            1,
        );
        const first = backend.play('first', 0.5);
        await finishClipLoad('first');
        const firstResult = await first;
        if (!firstResult.ok) {
            throw firstResult.error;
        }
        firstResult.value.stop();

        const second = backend.play('second', 0.75);
        await finishClipLoad('second');
        await expect(second).resolves.toMatchObject({ ok: true });
        const source = engine.sources[0];
        firstResult.value.stop();
        firstResult.value.setVolume(0.25);
        expect(source?.clip).toMatchObject({ name: 'second' });
        expect(source?.volume).toBe(0.75);
        expect(source?.stop).toHaveBeenCalledOnce();
    });

    it('waits for resume before playing a clip that loads during a pause', async () => {
        const backend = new CocosAudioBackend(
            new Node(),
            new CocosBundleLoader(),
            'arpg-common',
            'audio',
            1,
        );
        const playback = backend.play('first', 0.5);
        backend.pauseAll();
        await finishClipLoad('first');
        await expect(playback).resolves.toMatchObject({ ok: true });

        expect(engine.sources[0]?.play).not.toHaveBeenCalled();
        backend.resumeAll();
        backend.resumeAll();
        expect(engine.sources[0]?.play).toHaveBeenCalledOnce();
    });

    it('frees the reserved slot when playback setup throws before delivery', async () => {
        const backend = new CocosAudioBackend(
            new Node(),
            new CocosBundleLoader(),
            'arpg-common',
            'audio',
            1,
        );
        const playback = backend.play('first', 0.5);
        await vi.waitFor(() => expect(engine.requests.has('audio/first')).toBe(true));
        const play = engine.sources[0]?.play as unknown as {
            mockImplementationOnce: (implementation: () => void) => void;
        };
        play.mockImplementationOnce(() => {
            throw new Error('audio failed');
        });
        await finishClipLoad('first');

        await expect(playback).rejects.toThrow('audio failed');
        const retried = backend.play('second', 0.5);
        await finishClipLoad('second');
        await expect(retried).resolves.toMatchObject({ ok: true });
        backend.dispose();
    });
});
