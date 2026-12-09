import { Node } from 'cc';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CocosBundleLoader } from '../../../assets/scripts/framework/adapters/cocos/CocosBundleLoader';
import { CocosUiPresenter } from '../../../assets/scripts/framework/adapters/cocos/CocosUiPresenter';

import { CancelSource } from '@framework/kernel';
import { NavigationService } from '@framework/ui-flow';

interface TestBundle {
    readonly name: string;
    readonly load: (path: string, type: unknown, callback: PrefabCallback) => void;
    readonly releaseAll: () => void;
}

type BundleCallback = (error: Error | null, bundle?: TestBundle) => void;
type PrefabCallback = (error: Error | null, prefab?: object) => void;

const engine = vi.hoisted(() => ({
    bundles: new Map<string, TestBundle>(),
    bundleRequests: [] as BundleCallback[],
    prefabRequests: [] as PrefabCallback[],
    instantiate: vi.fn(() => ({ active: false, destroy: vi.fn(), setSiblingIndex: vi.fn() })),
}));

vi.mock('cc', () => ({
    AssetManager: {},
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
    instantiate: engine.instantiate,
    Node: class {
        public addChild(_node: object): void {}
    },
    path: { basename: (name: string) => name.split('/').pop() ?? name },
    Prefab: class {},
}));

function createBundle(name: string): TestBundle {
    const bundle = {
        name,
        load: (_path: string, _type: unknown, callback: PrefabCallback) => {
            engine.prefabRequests.push(callback);
        },
        releaseAll: vi.fn(),
    };
    engine.bundles.set(name, bundle);
    return bundle;
}

function finishBundleLoad(bundle: TestBundle): void {
    for (const callback of engine.bundleRequests.splice(0)) {
        callback(null, bundle);
    }
}

const route = { key: 'settings', bundle: 'ui', prefab: 'Settings', allowDuplicate: false };

beforeEach(() => {
    engine.bundles.clear();
    engine.bundleRequests.length = 0;
    engine.prefabRequests.length = 0;
    engine.instantiate.mockClear();
});

describe('CocosBundleLoader', () => {
    it('shares an in-flight load and releases the bundle after the final loader releases it', async () => {
        const first = new CocosBundleLoader();
        const second = new CocosBundleLoader();
        const firstLoad = first.load('ui');
        const secondLoad = second.load('ui');
        const requestCount = engine.bundleRequests.length;
        const bundle = createBundle('ui');
        finishBundleLoad(bundle);

        await expect(firstLoad).resolves.toEqual({ ok: true, value: bundle });
        await expect(secondLoad).resolves.toEqual({ ok: true, value: bundle });
        first.release('ui', true);
        first.release('ui');
        expect(engine.bundles.get('ui')).toBe(bundle);
        expect(bundle.releaseAll).not.toHaveBeenCalled();

        second.release('ui');
        expect(bundle.releaseAll).toHaveBeenCalledOnce();
        expect(engine.bundles.has('ui')).toBe(false);
        expect(requestCount).toBe(1);
    });

    it('does not remove unowned or preloaded bundles', async () => {
        const bundle = createBundle('ui');
        const loader = new CocosBundleLoader();
        loader.release('ui', true);
        expect(engine.bundles.get('ui')).toBe(bundle);

        await expect(loader.load('ui')).resolves.toEqual({ ok: true, value: bundle });
        loader.release('ui');
        expect(engine.bundles.get('ui')).toBe(bundle);
        expect(bundle.releaseAll).not.toHaveBeenCalled();
    });

    it('lets a caller release its lease twice without taking another lease', async () => {
        const loader = new CocosBundleLoader();
        const firstLoad = loader.acquire('ui');
        const secondLoad = loader.acquire('ui');
        const bundle = createBundle('ui');
        finishBundleLoad(bundle);
        const first = await firstLoad;
        const second = await secondLoad;
        if (!first.ok || !second.ok) {
            throw new Error('Expected both acquisitions to succeed');
        }

        first.value.dispose();
        first.value.dispose();
        loader.release('ui', true);
        expect(engine.bundles.get('ui')).toBe(second.value.bundle);

        second.value.dispose();
        expect(bundle.releaseAll).toHaveBeenCalledOnce();
        expect(engine.bundles.has('ui')).toBe(false);
    });

    it('retries a bundle load after the shared attempt fails', async () => {
        const loader = new CocosBundleLoader();
        const first = loader.load('ui');
        const second = new CocosBundleLoader().load('ui');
        const requestCount = engine.bundleRequests.length;
        for (const callback of engine.bundleRequests.splice(0)) {
            callback(new Error('network error'));
        }
        await expect(first).resolves.toMatchObject({
            ok: false,
            error: { code: 'bundle-load-error' },
        });
        await expect(second).resolves.toMatchObject({
            ok: false,
            error: { code: 'bundle-load-error' },
        });

        const retried = loader.load('ui');
        expect(engine.bundleRequests).toHaveLength(1);
        const bundle = createBundle('ui');
        finishBundleLoad(bundle);
        await expect(retried).resolves.toMatchObject({ ok: true, value: bundle });
        loader.release('ui');
        expect(requestCount).toBe(1);
    });

    it('retains a cached bundle before its last existing lease can be disposed', async () => {
        const loader = new CocosBundleLoader();
        const opening = loader.acquire('ui');
        const bundle = createBundle('ui');
        finishBundleLoad(bundle);
        const first = await opening;
        if (!first.ok) {
            throw first.error;
        }

        const acquiring = loader.acquire('ui');
        first.value.dispose();
        expect(engine.bundles.get('ui')).toBe(bundle);
        expect(engine.bundleRequests).toHaveLength(0);
        const acquired = await acquiring;
        if (!acquired.ok) {
            throw acquired.error;
        }
        acquired.value.dispose();
        expect(engine.bundles.has('ui')).toBe(false);
    });

    it('rejects distinct sources that would alias the same engine bundle', async () => {
        const loader = new CocosBundleLoader();
        const opening = loader.acquire('https://one.example/ui');
        const conflict = loader.acquire('https://two.example/ui');
        const bundle = createBundle('ui');
        finishBundleLoad(bundle);
        await expect(conflict).resolves.toMatchObject({
            ok: false,
            error: { code: 'bundle-source-conflict' },
        });
        const first = await opening;
        if (!first.ok) {
            throw first.error;
        }
        await expect(loader.acquire('ui')).resolves.toMatchObject({
            ok: false,
            error: { code: 'bundle-source-conflict' },
        });
        first.value.dispose();
    });

    it('shares matching versioned requests and refuses an incompatible version', async () => {
        const loader = new CocosBundleLoader();
        const first = loader.acquire('https://assets.example/ui', 'old');
        const same = loader.acquire('https://assets.example/ui', 'old');
        expect(engine.bundleRequests).toHaveLength(1);
        const bundle = createBundle('ui');
        finishBundleLoad(bundle);
        await expect(loader.acquire('https://assets.example/ui', 'new')).resolves.toMatchObject({
            ok: false,
            error: { code: 'bundle-source-conflict' },
        });
        for (const result of await Promise.all([first, same])) {
            if (!result.ok) {
                throw result.error;
            }
            expect(result.value.bundle).toBe(bundle);
            result.value.dispose();
        }
        expect(engine.bundles.has('ui')).toBe(false);
    });

    it('preserves the original acquisition while later callers briefly lease the loaded bundle', async () => {
        const loader = new CocosBundleLoader();
        const firstLoad = loader.acquire('ui');
        const bundle = createBundle('ui');
        finishBundleLoad(bundle);

        const observations: Array<TestBundle | undefined> = [];
        const laterLoads: Promise<void>[] = [];
        for (let attempt = 0; attempt < 8; attempt += 1) {
            const laterLoad = loader.acquire('ui').then((result) => {
                if (!result.ok) {
                    throw result.error;
                }
                result.value.dispose();
                observations.push(engine.bundles.get('ui'));
            });
            laterLoads.push(laterLoad);
            await Promise.resolve();
        }
        finishBundleLoad(bundle);
        await Promise.all(laterLoads);

        const first = await firstLoad;
        if (!first.ok) {
            throw first.error;
        }
        expect(observations).toEqual(Array<TestBundle>(8).fill(bundle));
        first.value.dispose();
    });
});

describe('CocosUiPresenter', () => {
    it('shares only an in-flight prefab load for independently opened pages', async () => {
        const presenter = new CocosUiPresenter(new Node(), new CocosBundleLoader());
        const first = presenter.showScreen(route, { title: 'first' });
        const other = new CocosUiPresenter(new Node(), new CocosBundleLoader());
        const second = other.showScreen({ ...route, key: 'other' }, { title: 'second' });
        finishBundleLoad(createBundle('ui'));
        await vi.waitFor(() => expect(engine.prefabRequests.length).toBeGreaterThanOrEqual(1));
        const requests = engine.prefabRequests.splice(0);
        for (const callback of requests) {
            callback(null, {});
        }

        const results = await Promise.all([first, second]);
        expect(requests).toHaveLength(1);
        expect(engine.instantiate).toHaveBeenCalledTimes(2);
        expect(results.every(({ ok }) => ok)).toBe(true);
        presenter.dispose();
        other.dispose();
    });
    it('gives duplicate navigation entries independent nodes and bundle leases', async () => {
        const reusableRoute = { ...route, allowDuplicate: true };
        const presenter = new CocosUiPresenter(new Node(), new CocosBundleLoader());
        const initialized: unknown[] = [];
        presenter.setScreenInitializer((_route, _node, parameters) => {
            initialized.push(parameters.id);
        });
        const navigation = new NavigationService(new Map([[route.key, reusableRoute]]), presenter);
        const first = navigation.push(route.key, { id: 'first' }, new CancelSource().token);
        await vi.waitFor(() => expect(engine.bundleRequests).toHaveLength(1));
        const bundle = createBundle('ui');
        finishBundleLoad(bundle);
        await vi.waitFor(() => expect(engine.prefabRequests).toHaveLength(1));
        engine.prefabRequests.shift()?.(null, {});
        await expect(first).resolves.toMatchObject({ ok: true });

        const second = navigation.openModal(route.key, { id: 'second' });
        await vi.waitFor(() => expect(engine.prefabRequests).toHaveLength(1));
        engine.prefabRequests.shift()?.(null, {});
        await expect(second).resolves.toMatchObject({ ok: true });
        expect(initialized).toEqual(['first', 'second']);

        const firstNode = engine.instantiate.mock.results[0]?.value;
        const secondNode = engine.instantiate.mock.results[1]?.value;
        expect(firstNode).not.toBe(secondNode);
        await expect(navigation.back()).resolves.toMatchObject({ ok: true });
        expect(firstNode?.active).toBe(true);
        expect(firstNode?.destroy).not.toHaveBeenCalled();
        expect(secondNode?.destroy).toHaveBeenCalledTimes(1);
        expect(engine.bundles.get('ui')).toBe(bundle);

        presenter.dispose();
        expect(firstNode?.destroy).toHaveBeenCalledTimes(1);
        expect(secondNode?.destroy).toHaveBeenCalledTimes(1);
        expect(engine.bundles.has('ui')).toBe(false);
    });
    it('releases the bundle when the prefab cannot be loaded', async () => {
        const presenter = new CocosUiPresenter(new Node(), new CocosBundleLoader());
        const showing = presenter.showScreen(route, {});
        const bundle = createBundle('ui');
        finishBundleLoad(bundle);
        await vi.waitFor(() => expect(engine.prefabRequests).toHaveLength(1));
        engine.prefabRequests.shift()?.(new Error('missing prefab'));

        await expect(showing).resolves.toMatchObject({ ok: false });
        expect(engine.bundles.has('ui')).toBe(false);
    });

    it('holds the bundle for a cached screen and releases it when disposing the presenter', async () => {
        const presenter = new CocosUiPresenter(new Node(), new CocosBundleLoader());
        const showing = presenter.showScreen(route, {});
        const bundle = createBundle('ui');
        finishBundleLoad(bundle);
        await vi.waitFor(() => expect(engine.prefabRequests).toHaveLength(1));
        engine.prefabRequests.shift()?.(null, {});

        await expect(showing).resolves.toMatchObject({ ok: true });
        await presenter.hideScreen(route);
        expect(engine.bundles.get('ui')).toBe(bundle);

        await expect(presenter.showScreen(route, {})).resolves.toMatchObject({ ok: true });
        expect(engine.instantiate.mock.results[0]?.value.setSiblingIndex).toHaveBeenCalledWith(-1);
        presenter.dispose();
        expect(engine.bundles.has('ui')).toBe(false);
    });

    it('restores the cached screen visibility if its initializer throws', async () => {
        const presenter = new CocosUiPresenter(new Node(), new CocosBundleLoader());
        const showing = presenter.showScreen(route, {});
        finishBundleLoad(createBundle('ui'));
        await vi.waitFor(() => expect(engine.prefabRequests).toHaveLength(1));
        engine.prefabRequests.shift()?.(null, {});
        await expect(showing).resolves.toMatchObject({ ok: true });
        await presenter.hideScreen(route);

        presenter.setScreenInitializer(() => {
            throw new Error('initializer failed');
        });
        await expect(presenter.showScreen(route, {})).rejects.toThrow('initializer failed');
        expect(engine.instantiate.mock.results[0]?.value.active).toBe(false);
        expect(engine.bundles.has('ui')).toBe(true);
        presenter.dispose();
    });

    it('does not instantiate a screen if the presenter is disposed while loading a prefab', async () => {
        const presenter = new CocosUiPresenter(new Node(), new CocosBundleLoader());
        const showing = presenter.showScreen(route, {});
        const bundle = createBundle('ui');
        finishBundleLoad(bundle);
        await vi.waitFor(() => expect(engine.prefabRequests).toHaveLength(1));
        presenter.dispose();
        engine.prefabRequests.shift()?.(null, {});

        await expect(showing).resolves.toMatchObject({ ok: false });
        expect(engine.instantiate).not.toHaveBeenCalled();
        expect(engine.bundles.has('ui')).toBe(false);
    });
});
