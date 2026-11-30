import { describe, expect, it } from 'vitest';

import { succeed } from '@framework/kernel';
import type { OperationResult } from '@framework/kernel';
import { AudioService } from '@framework/modules/audio';
import type { AudioBackend, AudioPlayback } from '@framework/modules/audio';

class MemoryAudioBackend implements AudioBackend {
    public playCount = 0;

    public async play(): Promise<OperationResult<AudioPlayback>> {
        this.playCount += 1;
        const playback: AudioPlayback = {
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
});
