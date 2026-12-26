import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IpcMainInvokeEvent, WebContents } from 'electron';
import { PLUGIN_IPC_CHANNELS } from '../../src/services/ipc/plugin-ipc-channels.ts';
import { PluginMainIpc } from '../plugin-ipc.ts';

const electronMocks = vi.hoisted(() => ({
	handle: vi.fn()
}));

vi.mock('electron', () => ({ ipcMain: { handle: electronMocks.handle } }));
vi.mock('../ipc-security.ts', () => ({ requireEditorSender: vi.fn() }));

const makeEvent = (): IpcMainInvokeEvent => ({ sender: {} as WebContents }) as IpcMainInvokeEvent;

const makeTarget = (): { target: WebContents; send: ReturnType<typeof vi.fn> } => {
	const send = vi.fn();
	return {
		send,
		target: { isDestroyed: () => false, send } as unknown as WebContents
	};
};

beforeEach(() => {
	electronMocks.handle.mockClear();
});

describe('PluginMainIpc', () => {
	it('registers a single generic IPC channel and dispatches by plugin id + method', async () => {
		const authorize = vi.fn();
		const registry = new PluginMainIpc(authorize);
		registry.register({
			id: 'test.extension',
			activate(ctx) {
				ctx.handle('echo', (_event, payload) => ({ echoed: payload }));
			}
		});
		registry.install();
		expect(electronMocks.handle).toHaveBeenCalledWith(
			PLUGIN_IPC_CHANNELS.invoke,
			expect.any(Function)
		);
		const handler = electronMocks.handle.mock.calls[0][1] as (
			event: IpcMainInvokeEvent,
			request: unknown
		) => Promise<unknown>;
		const event = makeEvent();
		await expect(
			handler(event, { pluginId: 'test.extension', method: 'echo', payload: 42 })
		).resolves.toEqual({ echoed: 42 });
		expect(authorize).toHaveBeenCalledWith(event.sender);
	});

	it('rejects malformed requests and unknown plugin methods', async () => {
		const registry = new PluginMainIpc(() => undefined);
		registry.register({
			id: 'test.extension',
			activate(ctx) {
				ctx.handle('echo', () => 'ok');
			}
		});
		const event = makeEvent();
		await expect(registry.handleRequest(event, null)).rejects.toThrow('invalid plugin IPC');
		await expect(
			registry.handleRequest(event, { pluginId: 'test.extension', method: 'missing' })
		).rejects.toThrow('unknown plugin IPC method: test.extension.missing');
	});

	it('sends extension events in a namespaced envelope', () => {
		const registry = new PluginMainIpc(() => undefined);
		const { target, send } = makeTarget();
		registry.register({
			id: 'test.extension',
			activate(ctx) {
				ctx.emit(target, 'chat.delta', { streamId: 's1', text: 'hi' });
			}
		});
		expect(send).toHaveBeenCalledWith(PLUGIN_IPC_CHANNELS.event, {
			pluginId: 'test.extension',
			event: 'chat.delta',
			payload: { streamId: 's1', text: 'hi' }
		});
	});

	it('rejects duplicate plugin registration and duplicate methods', () => {
		const registry = new PluginMainIpc(() => undefined);
		registry.register({
			id: 'test.extension',
			activate(ctx) {
				ctx.handle('echo', () => 'ok');
			}
		});
		expect(() =>
			registry.register({
				id: 'test.extension',
				activate() {}
			})
		).toThrow('duplicate plugin main IPC extension');
		const second = new PluginMainIpc(() => undefined);
		expect(() =>
			second.register({
				id: 'test.extension',
				activate(ctx) {
					ctx.handle('echo', () => 'one');
					ctx.handle('echo', () => 'two');
				}
			})
		).toThrow('duplicate plugin IPC method');
	});
});
