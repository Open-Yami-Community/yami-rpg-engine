import { PluginMainIpc, type PluginMainExtension } from './plugin-ipc.ts';

interface PluginMainModule {
	pluginId?: unknown;
	activate?: unknown;
	deactivate?: unknown;
}

const modules = import.meta.glob<PluginMainModule>('../src/plugins/builtin/*/main/index.ts', {
	eager: true
});

export function registerBuiltinMainExtensions(): void {
	const registry = new PluginMainIpc();
	for (const [file, module] of Object.entries(modules)) {
		if (typeof module.pluginId !== 'string' || typeof module.activate !== 'function') {
			console.warn(`[yami] invalid builtin plugin main module: ${file}`);
			continue;
		}
		const extension: PluginMainExtension = {
			id: module.pluginId,
			activate: module.activate as PluginMainExtension['activate'],
			deactivate:
				typeof module.deactivate === 'function'
					? (module.deactivate as PluginMainExtension['deactivate'])
					: undefined
		};
		try {
			registry.register(extension);
		} catch (error) {
			console.warn(`[yami] failed to register builtin plugin main "${file}":`, error);
		}
	}
	registry.install();
}
