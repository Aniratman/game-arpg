import { Prefab, SpriteFrame } from 'cc';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CocosAssetScope } from '../../../assets/scripts/framework/adapters/cocos/CocosAssetScope';
import { CocosBundleLoader } from '../../../assets/scripts/framework/adapters/cocos/CocosBundleLoader';

import { succeed } from '@framework/kernel';
import type { OperationResult } from '@framework/kernel';

interface TestBundle {
    readonly name: string;
    readonly load: (assetPath: string, type: unknown, callback: AssetCallback) => void;
    readonly releaseAll: () => void;
}

type BundleCallback = (error: Error | null, bundle?: TestBundle) => void;
type AssetCallback = (error: Error | null, asset?: TestAsset) => void;

interface TestAsset {
    readonly name: string;
    addRef: ReturnType<typeof vi.fn>;
    decRef: ReturnType<typeof vi.fn>;
}

const engine = vi.hoisted(() => ({
    bundles: new Map<string, TestBundle>(),
    bundleRequests: [] as BundleCallback[],
    assetRequests: [] as { path: string; callback: AssetCallback }[],
}));

vi.mock('cc', () => ({
    Prefab: class {},
    SpriteFrame: class {},
    assetManager: {
        getBundle: (name: string) => engine.bundles.get(name) ?? null,
        loadBundle: (
            _name: string,
            options: BundleCallback | { readonly version: string },
            callback?: BundleCallback,
        ) => {
            const completion = typeof options === 'function' ? options : callback;
            if (completion === undefined) {
                throw new Error('Missing Bundle completion callback');
            }
            engine.bundleRequests.push(completion);
        },
        removeBundle: (bundle: TestBundle) => engine.bundles.delete(bundle.name),
    },
    path: { basename: (name: string) => name.split('/').pop() ?? name },
}));

function createBundle(name: string): TestBundle {
    const bundle: TestBundle = {
        name,
        load: (assetPath, _type, callback) => {
            engine.assetRequests.push({ path: assetPath, callback });
        },
        releaseAll: vi.fn(),
    };
    engine.bundles.set(name, bundle);
    return bundle;
}

function finishBundleLoad(error: Error | null, bundle?: TestBundle): void {
    for (const callback of engine.bundleRequests.splice(0)) {
        callback(error, bundle);
    }
}

function createAsset(name: string): TestAsset {
    return { name, addRef: vi.fn(), decRef: vi.fn() };
}

function finishNextAssetLoad(asset: TestAsset | Error): void {
    const request = engine.assetRequests.shift();
    if (request === undefined) {
        throw new Error('Missing asset request');
    }
    request.callback(
        asset instanceof Error ? asset : null,
        asset instanceof Error ? undefined : asset,
    );
}

beforeEach(() => {
    engine.bundles.clear();
    engine.bundleRequests.length = 0;
    engine.assetRequests.length = 0;
});

describe('CocosAssetScope', () => {
    it('shares one asset load across concurrent handles and releases on the last dispose', async () => {
        const assetScope = new CocosAssetScope(new CocosBundleLoader());
        const first = assetScope.acquire('ui', 'icons/sword', Prefab);
        const second = assetScope.acquire('ui', 'icons/sword', Prefab);
        finishBundleLoad(null, createBundle('ui'));
        await vi.waitFor(() => expect(engine.assetRequests).toHaveLength(1));

        const asset = createAsset('sword');
        finishNextAssetLoad(asset);
        const [firstResult, secondResult] = await Promise.all([first, second]);
        if (!firstResult.ok || !secondResult.ok) {
            throw new Error('Expected both loads to succeed');
        }

        expect(engine.assetRequests).toHaveLength(0);
        expect(asset.addRef).toHaveBeenCalledTimes(1);
        expect(firstResult.value.asset).toBe(secondResult.value.asset);
        firstResult.value.dispose();
        expect(asset.decRef).not.toHaveBeenCalled();
        secondResult.value.dispose();
        secondResult.value.dispose();
        expect(asset.decRef).toHaveBeenCalledTimes(1);
        expect(engine.bundles.has('ui')).toBe(false);
        assetScope.dispose();
    });

    it('keeps entries for distinct constructors separate', async () => {
        const assetScope = new CocosAssetScope(new CocosBundleLoader());
        const prefab = assetScope.acquire('ui', 'icons/sword', Prefab);
        const frame = assetScope.acquire('ui', 'icons/sword', SpriteFrame);
        finishBundleLoad(null, createBundle('ui'));
        await vi.waitFor(() => expect(engine.assetRequests).toHaveLength(2));

        const prefabAsset = createAsset('prefab');
        const frameAsset = createAsset('frame');
        finishNextAssetLoad(prefabAsset);
        finishNextAssetLoad(frameAsset);
        const [prefabResult, frameResult] = await Promise.all([prefab, frame]);
        if (!prefabResult.ok || !frameResult.ok) {
            throw new Error('Expected both loads to succeed');
        }

        expect(prefabAsset.addRef).toHaveBeenCalledTimes(1);
        expect(frameAsset.addRef).toHaveBeenCalledTimes(1);
        prefabResult.value.dispose();
        frameResult.value.dispose();
        expect(prefabAsset.decRef).toHaveBeenCalledTimes(1);
        expect(frameAsset.decRef).toHaveBeenCalledTimes(1);
        assetScope.dispose();
    });

    it('releases the bundle when asset loading fails and retries on the next load', async () => {
        const assetScope = new CocosAssetScope(new CocosBundleLoader());
        const failed = assetScope.acquire('ui', 'missing', Prefab);
        finishBundleLoad(null, createBundle('ui'));
        await vi.waitFor(() => expect(engine.assetRequests).toHaveLength(1));
        finishNextAssetLoad(new Error('missing prefab'));

        await expect(failed).resolves.toMatchObject({
            ok: false,
            error: { code: 'bundle-asset-load-error' },
        });
        expect(engine.bundles.has('ui')).toBe(false);

        const retried = assetScope.acquire('ui', 'missing', Prefab);
        finishBundleLoad(null, createBundle('ui'));
        await vi.waitFor(() => expect(engine.assetRequests).toHaveLength(1));
        const asset = createAsset('late');
        finishNextAssetLoad(asset);
        await expect(retried).resolves.toMatchObject({ ok: true });
        expect(asset.addRef).toHaveBeenCalledTimes(1);
        assetScope.dispose();
    });

    it('passes bundle loading errors through unchanged', async () => {
        const assetScope = new CocosAssetScope(new CocosBundleLoader());
        const loading = assetScope.acquire('ui', 'icons/sword', Prefab);
        finishBundleLoad(new Error('network error'));

        await expect(loading).resolves.toMatchObject({
            ok: false,
            error: { code: 'bundle-load-error' },
        });
        assetScope.dispose();
    });

    it('releases every entry on dispose and rejects later loads', async () => {
        const assetScope = new CocosAssetScope(new CocosBundleLoader());
        const loading = assetScope.acquire('ui', 'icons/sword', Prefab);
        finishBundleLoad(null, createBundle('ui'));
        await vi.waitFor(() => expect(engine.assetRequests).toHaveLength(1));
        const asset = createAsset('sword');
        finishNextAssetLoad(asset);
        const result = await loading;
        if (!result.ok) {
            throw result.error;
        }

        assetScope.dispose();
        expect(asset.decRef).toHaveBeenCalledTimes(1);
        expect(engine.bundles.has('ui')).toBe(false);
        result.value.dispose();
        expect(asset.decRef).toHaveBeenCalledTimes(1);

        await expect(assetScope.acquire('ui', 'icons/sword', Prefab)).resolves.toMatchObject({
            ok: false,
            error: { code: 'asset-scope-disposed' },
        });
    });

    it('does not hand out a handle for a load that finishes after dispose', async () => {
        const assetScope = new CocosAssetScope(new CocosBundleLoader());
        const loading = assetScope.acquire('ui', 'icons/sword', Prefab);
        finishBundleLoad(null, createBundle('ui'));
        await vi.waitFor(() => expect(engine.assetRequests).toHaveLength(1));
        assetScope.dispose();

        const asset = createAsset('sword');
        finishNextAssetLoad(asset);
        await expect(loading).resolves.toMatchObject({
            ok: false,
            error: { code: 'asset-scope-disposed' },
        });
        expect(asset.addRef).not.toHaveBeenCalled();
        expect(asset.decRef).not.toHaveBeenCalled();
        expect(engine.bundles.has('ui')).toBe(false);
    });

    it('returns an OperationResult and the lease when retaining the asset throws', async () => {
        const leaseDispose = vi.fn();
        const asset = createAsset('broken');
        asset.addRef.mockImplementationOnce(() => {
            throw new Error('addRef failed');
        });
        let loadCalls = 0;
        const bundleLoader = {
            acquire: async () => succeed({ bundle: {} as never, dispose: leaseDispose }),
            loadAsset: async () => {
                loadCalls += 1;
                return succeed(asset);
            },
        } as unknown as CocosBundleLoader;
        const assetScope = new CocosAssetScope(bundleLoader);

        await expect(assetScope.acquire('ui', 'icons/broken', Prefab)).resolves.toMatchObject({
            ok: false,
            error: { code: 'asset-retain-error' },
        });
        expect(leaseDispose).toHaveBeenCalledTimes(1);

        const retried = await assetScope.acquire('ui', 'icons/broken', Prefab);
        if (!retried.ok) {
            throw retried.error;
        }
        expect(loadCalls).toBe(2);
        expect(asset.addRef).toHaveBeenCalledTimes(2);
        retried.value.dispose();
        expect(asset.decRef).toHaveBeenCalledTimes(1);
        expect(leaseDispose).toHaveBeenCalledTimes(2);
        assetScope.dispose();
    });

    it('returns an OperationResult and the lease when loading rejects', async () => {
        const leaseDispose = vi.fn();
        let attempts = 0;
        const bundleLoader = {
            acquire: async () => succeed({ bundle: {} as never, dispose: leaseDispose }),
            loadAsset: async () => {
                attempts += 1;
                if (attempts === 1) {
                    throw new Error('load rejected');
                }
                return succeed(createAsset('recovered'));
            },
        } as unknown as CocosBundleLoader;
        const assetScope = new CocosAssetScope(bundleLoader);

        await expect(assetScope.acquire('ui', 'icons/x', Prefab)).resolves.toMatchObject({
            ok: false,
            error: { code: 'bundle-asset-load-error' },
        });
        expect(leaseDispose).toHaveBeenCalledTimes(1);

        await expect(assetScope.acquire('ui', 'icons/x', Prefab)).resolves.toMatchObject({
            ok: true,
        });
        assetScope.dispose();
        expect(leaseDispose).toHaveBeenCalledTimes(2);
    });

    it('keeps pending waiters valid when a same-key load claims and releases first', async () => {
        const leaseDispose = vi.fn();
        const asset = createAsset('sword');
        let resolveLoad: ((result: OperationResult<TestAsset>) => void) | undefined;
        const bundleLoader = {
            acquire: async () => succeed({ bundle: {} as never, dispose: leaseDispose }),
            loadAsset: () =>
                new Promise<OperationResult<TestAsset>>((resolve) => {
                    resolveLoad = resolve;
                }),
        } as unknown as CocosBundleLoader;
        const assetScope = new CocosAssetScope(bundleLoader);
        const first = assetScope.acquire('ui', 'icons/sword', Prefab);
        const second = assetScope.acquire('ui', 'icons/sword', Prefab);
        await vi.waitFor(() => expect(resolveLoad).toBeDefined());

        resolveLoad?.(succeed(asset));
        const external = Promise.resolve().then(async () => {
            const result = await assetScope.acquire('ui', 'icons/sword', Prefab);
            if (result.ok) {
                result.value.dispose();
            }
        });

        const [firstResult, secondResult] = await Promise.all([first, second]);
        await external;
        if (!firstResult.ok || !secondResult.ok) {
            throw new Error('Expected both pending waiters to receive handles');
        }
        expect(asset.decRef).not.toHaveBeenCalled();
        firstResult.value.dispose();
        expect(asset.decRef).not.toHaveBeenCalled();
        secondResult.value.dispose();
        expect(asset.decRef).toHaveBeenCalledTimes(1);
        expect(leaseDispose).toHaveBeenCalledTimes(1);
        assetScope.dispose();
    });
});
