import { describe, expect, it, vi } from 'vitest';

import { AudioService } from '@framework/audio';
import type { AudioBackend, AudioPlayback } from '@framework/audio';
import { succeed } from '@framework/kernel';
import type { OperationResult } from '@framework/kernel';

class MemoryAudioBackend implements AudioBackend {
    public playCount = 0;
    public finishPlayback: (() => void) | undefined;

    public async play(): Promise<OperationResult<AudioPlayback>> {
        this.playCount += 1;
        const finished = new Promise<void>((resolve) => {
            this.finishPlayback = resolve;
        });
        const playback: AudioPlayback = {
            finished,
            stop: () => undefined,
            setVolume: () => undefined,
        };
        return succeed(playback);
    }

    public pauseAll(): void {}

    public resumeAll(): void {}
}

describe('音频模块', () => {
    it('超过并发上限时拒绝播放', async () => {
        const service = new AudioService(new MemoryAudioBackend());
        service.configureCue('hit', {
            maxConcurrent: 1,
            volumeGroup: 'sfx',
        });

        expect((await service.play('hit')).ok).toBe(true);
        expect((await service.play('hit')).ok).toBe(false);
    });

    it('释放播放句柄后允许再次播放', async () => {
        const service = new AudioService(new MemoryAudioBackend());
        service.configureCue('hit', {
            maxConcurrent: 1,
            volumeGroup: 'sfx',
        });

        const first = await service.play('hit');
        if (!first.ok) {
            throw first.error;
        }
        first.value.dispose();

        expect((await service.play('hit')).ok).toBe(true);
    });

    it('frees a cue when its playback finishes and ignores disposal of the ended handle', async () => {
        const backend = new MemoryAudioBackend();
        const service = new AudioService(backend);
        service.configureCue('hit', { maxConcurrent: 1, volumeGroup: 'sfx' });
        const first = await service.play('hit');
        if (!first.ok) {
            throw first.error;
        }

        backend.finishPlayback?.();
        await Promise.resolve();
        await expect(service.play('hit')).resolves.toMatchObject({ ok: true });

        first.value.dispose();
        await expect(service.play('hit')).resolves.toMatchObject({
            ok: false,
            error: { code: 'audio-concurrency-exceeded' },
        });
    });

    it('releases cue capacity if a custom backend rejects playback', async () => {
        const backend = new MemoryAudioBackend();
        vi.spyOn(backend, 'play').mockRejectedValueOnce(new Error('backend failed'));
        const service = new AudioService(backend);
        service.configureCue('hit', { maxConcurrent: 1, volumeGroup: 'sfx' });

        await expect(service.play('hit')).resolves.toMatchObject({
            ok: false,
            error: { code: 'audio-play-error' },
        });
        await expect(service.play('hit')).resolves.toMatchObject({ ok: true });
    });

    it('stops playback that resolves after service disposal', async () => {
        const backend = new MemoryAudioBackend();
        const stop = vi.fn();
        vi.spyOn(backend, 'play').mockResolvedValueOnce(succeed({ stop, setVolume: vi.fn() }));
        const service = new AudioService(backend);
        service.configureCue('hit', { maxConcurrent: 1, volumeGroup: 'sfx' });

        const play = service.play('hit');
        service.dispose();

        await expect(play).resolves.toMatchObject({
            ok: false,
            error: { code: 'audio-play-cancelled' },
        });
        expect(stop).toHaveBeenCalledOnce();
        await expect(service.play('hit')).resolves.toMatchObject({ ok: true });
    });
});
