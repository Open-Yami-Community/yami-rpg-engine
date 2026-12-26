import { ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron';
import { PLUGIN_IPC_CHANNELS } from '../src/services/ipc/plugin-ipc-channels.ts';
import { requireEditorSender } from './ipc-security.ts';

export type PluginMainHandler = (event: IpcMainInvokeEvent, payload: unknown) => unknown;

export interface PluginMainContext {
	readonly pluginId: string;
	handle(method: string, handler: PluginMainHandler): void;
	emit(target: WebContents, event: string, payload?: unknown): void;
}

export interface PluginMainExtension {
	readonly id: string;
	activate(ctx: PluginMainContext): void;
	deactivate?(): void;
}

interface PluginIpcRequest {
	pluginId?: unknown;
	method?: unknown;
	payload?: unknown;
}

const IDENTIFIER_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;
const keyOf = (pluginId: string, method: string): string => `${pluginId}\u0000${method}`;

export class PluginMainIpc {
	private readonly handlers = new Map<string, PluginMainHandler>();
	private readonly extensions = new Set<string>();
	private readonly authorize: (sender: WebContents) => void;

	constructor(authorize: (sender: WebContents) => void = requireEditorSender) {
		this.authorize = authorize;
	}

	register(extension: PluginMainExtension): void {
		if (!IDENTIFIER_RE.test(extension.id)) {
			throw new Error(`[yami] invalid plugin id for main IPC: ${extension.id}`);
		}
		if (this.extensions.has(extension.id)) {
			throw new Error(`[yami] duplicate plugin main IPC extension: ${extension.id}`);
		}
		this.extensions.add(extension.id);
		extension.activate({
			pluginId: extension.id,
			handle: (method, handler) => {
				if (!IDENTIFIER_RE.test(method)) {
					throw new Error(`[yami] invalid plugin IPC method: ${method}`);
				}
				const key = keyOf(extension.id, method);
				if (this.handlers.has(key)) {
					throw new Error(
						`[yami] duplicate plugin IPC method: ${extension.id}.${method}`
					);
				}
				this.handlers.set(key, handler);
			},
			emit: (target, event, payload) => {
				if (!IDENTIFIER_RE.test(event)) {
					throw new Error(`[yami] invalid plugin IPC event: ${event}`);
				}
				if (target.isDestroyed()) return;
				target.send(PLUGIN_IPC_CHANNELS.event, {
					pluginId: extension.id,
					event,
					payload
				});
			}
		});
	}

	async handleRequest(event: IpcMainInvokeEvent, request: unknown): Promise<unknown> {
		this.authorize(event.sender);
		if (!request || typeof request !== 'object') {
			throw new Error('[yami] invalid plugin IPC request');
		}
		const { pluginId, method, payload } = request as PluginIpcRequest;
		if (typeof pluginId !== 'string' || typeof method !== 'string') {
			throw new Error('[yami] invalid plugin IPC request');
		}
		const handler = this.handlers.get(keyOf(pluginId, method));
		if (!handler) {
			throw new Error(`[yami] unknown plugin IPC method: ${pluginId}.${method}`);
		}
		return await handler(event, payload);
	}

	install(): void {
		ipcMain.handle(PLUGIN_IPC_CHANNELS.invoke, (event, request: unknown) =>
			this.handleRequest(event, request)
		);
	}
}
