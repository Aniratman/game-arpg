import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function readStartScene(projectRoot: string): Promise<string> {
    const meta: unknown = JSON.parse(
        await readFile(join(projectRoot, 'assets', 'scenes', 'Boot.scene.meta'), 'utf8'),
    );
    if (
        typeof meta !== 'object' ||
        meta === null ||
        !('uuid' in meta) ||
        typeof meta.uuid !== 'string' ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(meta.uuid)
    ) {
        throw new Error('Missing valid UUID in assets/scenes/Boot.scene.meta');
    }
    return meta.uuid;
}
