import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PluginHost } from '@open-yami/plugin-host';
import type { PluginManifest, ProjectSummary } from '@open-yami/plugin-sdk';
import { loadSandboxedPlugin } from '@app/plugins/sandbox-host';

const summary: ProjectSummary = {
	open: true,
	name: 'Demo.yamirpg',
	path: 'F:/demo/Demo.yamirpg'
};

function manifest(id: string, permissions: string[] = []): PluginManifest {
	return {
		manifestVersion: 3,
		kind: 'editor',
		id,
		version: '1.0.0',
		permissions: permissions as PluginManifest['permissions'],
		engines: { editor: '^1.0.0', core: '^1.0.0', pluginApi: '^2.0.0' },
		contributes: { commands: [{ id: `${id}.run`, title: 'Run' }] }
	};
}

function createBridge() {
	const created: Array<{ core: { project: ProjectSummary | null } }> = [];
	const bridge = {
		setHostHandler: vi.fn(),
		setNotificationHandler: vi.fn(),
		createPlugin: vi.fn(async (init: { core: { project: ProjectSummary | null } }) => {
			created.push(init);
		}),
		callPlugin: vi.fn(async () => undefined),
		destroyPlugin: vi.fn()
	};
	window.yamiPluginSandbox = bridge;
	return { bridge, created };
}

function createHost(): PluginHost {
	return new PluginHost({
		editorVersion: '1.0.0',
		coreVersion: '1.0.0',
		createCore: (_info, guard) => ({
			info: { editor: '1.0.0', core: '1.0.0', pluginApi: '2.0.0' },
			project: {
				summary: () => {
					guard.require('project:read', 'project.summary()');
					return summary;
				}
			}
		})
	});
}

function sandboxSource(pluginManifest: PluginManifest) {
	return {
		id: pluginManifest.id,
		version: pluginManifest.version,
		manifest: pluginManifest,
		entryUrl: 'blob:sandbox-entry',
		dir: 'project:test'
	};
}

describe('sandbox host project permission bridge', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
	});

	it('activates plugins without project:read and passes a null project summary', async () => {
		const { created } = createBridge();
		const host = createHost();
		const pluginManifest = manifest('acme.sandbox.runtime-only');
		await host.addSource({
			manifest: pluginManifest,
			load: () => loadSandboxedPlugin(sandboxSource(pluginManifest))
		});
		await host.activate(pluginManifest.id);
		expect(host.get(pluginManifest.id)?.state).toBe('active');
		expect(created).toHaveLength(1);
		expect(created[0].core.project).toBeNull();
	});

	it('passes the project summary to plugins with project:read and updates it on project events', async () => {
		const { bridge, created } = createBridge();
		const host = createHost();
		const pluginManifest = manifest('acme.sandbox.project-reader', ['project:read']);
		await host.addSource({
			manifest: pluginManifest,
			load: () => loadSandboxedPlugin(sandboxSource(pluginManifest))
		});
		await host.activate(pluginManifest.id);
		expect(created[0].core.project).toEqual(summary);
		host.emit('project:opened', { name: summary.name, path: summary.path });
		await vi.waitFor(() => {
			expect(bridge.callPlugin).toHaveBeenCalledWith(pluginManifest.id, 'setProject', {
				summary
			});
		});
	});

	it('keeps syncing project events for plugins without project:read without throwing', async () => {
		const { bridge, created } = createBridge();
		const host = createHost();
		const pluginManifest = manifest('acme.sandbox.no-project');
		await host.addSource({
			manifest: pluginManifest,
			load: () => loadSandboxedPlugin(sandboxSource(pluginManifest))
		});
		await host.activate(pluginManifest.id);
		host.emit('project:opened', { name: summary.name, path: summary.path });
		await vi.waitFor(() => {
			expect(bridge.callPlugin).toHaveBeenCalledWith(pluginManifest.id, 'setProject', {
				summary: null
			});
		});
		expect(created[0].core.project).toBeNull();
	});
});
