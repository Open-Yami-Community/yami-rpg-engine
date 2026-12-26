import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startChat } from '@app/plugins/builtin/ai/services/client.ts';

type Listener = (payload: unknown) => void;

const ipcMocks = vi.hoisted(() => {
	const listeners = new Map<string, Listener>();
	return {
		listeners,
		off: vi.fn(),
		on: vi.fn((_pluginId: string, event: string, listener: Listener) => {
			listeners.set(event, listener);
			return () => {
				listeners.delete(event);
				ipcMocks.off(event);
			};
		}),
		invoke: vi.fn()
	};
});

vi.mock('@app/services/ipc/plugin-ipc.ts', () => ({
	invokePluginMain: ipcMocks.invoke,
	onPluginMainEvent: ipcMocks.on
}));

const config = {
	baseUrl: 'https://example.com/v1',
	apiKey: 'key',
	model: 'model',
	temperature: 0.3,
	maxTokens: 100
};

beforeEach(() => {
	ipcMocks.listeners.clear();
	ipcMocks.on.mockClear();
	ipcMocks.off.mockClear();
	ipcMocks.invoke.mockReset();
	ipcMocks.invoke.mockImplementation(async () => ({ streamId: '' }));
});

describe('ai chat client', () => {
	it('只转发本流的 delta，并在 done 后清理监听', () => {
		const onDelta = vi.fn();
		const onDone = vi.fn();
		const session = startChat(config, [], { onDelta, onDone });

		const delta = ipcMocks.listeners.get('chat.delta')!;
		delta({ streamId: 'other', text: 'ignore' });
		delta({ streamId: session.streamId, text: 'hi' });
		expect(onDelta).toHaveBeenCalledWith('hi');

		const done = ipcMocks.listeners.get('chat.done')!;
		done({ streamId: session.streamId });
		expect(onDone).toHaveBeenCalledTimes(1);
		expect(ipcMocks.off).toHaveBeenCalled();
	});

	it('abort 时清理监听并通知主进程', () => {
		ipcMocks.invoke.mockImplementation(async () => true);
		const session = startChat(config, [], {});
		session.abort();
		expect(ipcMocks.invoke).toHaveBeenCalledWith(
			'open-yami.builtin.ai',
			'chat.abort',
			session.streamId
		);
	});

	it('invoke 失败时回调 onError', async () => {
		ipcMocks.invoke.mockImplementation(async () => {
			throw new Error('bridge down');
		});
		const onError = vi.fn();
		startChat(config, [], { onError });
		await vi.waitFor(() => {
			expect(onError).toHaveBeenCalled();
		});
		expect(onError.mock.calls[0][0].message).toContain('bridge down');
	});

	it('错误事件只处理本流', () => {
		const onError = vi.fn();
		const session = startChat(config, [], { onError });
		const error = ipcMocks.listeners.get('chat.error')!;
		error({ streamId: 'other', code: 'x', message: 'ignore' });
		error({ streamId: session.streamId, code: 'http-500', message: 'boom' });
		expect(onError).toHaveBeenCalledTimes(1);
		expect(onError.mock.calls[0][0].code).toBe('http-500');
	});
});
