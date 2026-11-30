import { sys } from 'cc';

import type { SaveStorage } from '@framework/kernel';

export class CocosSaveStorage implements SaveStorage {
    public async read(key: string): Promise<string | null> {
        return sys.localStorage.getItem(key);
    }

    public async write(key: string, value: string): Promise<void> {
        sys.localStorage.setItem(key, value);
    }

    public async remove(key: string): Promise<void> {
        sys.localStorage.removeItem(key);
    }
}
