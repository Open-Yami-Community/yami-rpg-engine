import { YamiIpc } from './bridge.ts';

export function invokePluginMain<T = unknown>(
	pluginId: string,
	method: string,
	payload?: unknown
): Promise<T> {
	return YamiIpc.pluginIpc.invoke(pluginId, method, payload) as Promise<T>;
}

export function onPluginMainEvent(
	pluginId: string,
	event: string,
	listener: (payload: unknown) => void
): () => void {
	const handler = (payload: unknown): void => listener(payload);
	YamiIpc.pluginIpc.on(pluginId, event, handler);
	return () => YamiIpc.pluginIpc.off(pluginId, event, handler);
}
