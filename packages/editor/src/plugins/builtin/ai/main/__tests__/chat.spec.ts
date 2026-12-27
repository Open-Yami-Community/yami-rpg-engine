import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PluginMainContext } from '../../../../../../main/plugin-ipc.ts';
import { AI_MAIN_EVENTS, AI_MAIN_METHODS, AI_PLUGIN_ID } from '../../constants.ts';
import type { AiChatConfig, AiChatRequest } from '../../ipc/api.ts';
import { activate } from '../index.ts';

type FakeSender = { id: string };

interface SentEvent {
	sender: FakeSender;
	event: string;
	payload: Record<string, unknown>;
}

const handlers = new Map<string, (event: { sender: FakeSender }, payload: unknown) => unknown>();
const sent: SentEvent[] = [];

const ctx = {
	pluginId: AI_PLUGIN_ID,
	handle: (
		method: string,
		handler: (event: { sender: FakeSender }, payload: unknown) => unknown
	) => {
		handlers.set(method, handler);
	},
	emit: (sender: FakeSender, event: string, payload?: unknown) => {
		sent.push({ sender, event, payload: payload as Record<string, unknown> });
	}
} as unknown as PluginMainContext;

const makeSender = (): FakeSender => ({ id: 'sender' });

const makeRequest = (overrides: Partial<AiChatRequest> = {}): AiChatRequest => ({
	streamId: 'stream-1',
	config: {
		baseUrl: 'https://example.com/v1',
		apiKey: 'key',
		model: 'model',
		temperature: 0.3,
		maxTokens: 100
	},
	messages: [{ role: 'user', content: 'hello' }],
	...overrides
});

const sseResponse = (chunks: string[]): unknown => ({
	ok: true,
	status: 200,
	statusText: 'OK',
	headers: { get: () => 'text/event-stream' },
	body: {
		getReader: () => {
			let index = 0;
			return {
				read: async () =>
					index < chunks.length
						? { value: new TextEncoder().encode(chunks[index++]), done: false }
						: { value: undefined, done: true }
			};
		}
	},
	text: async () => '',
	json: async () => ({})
});

const call = (method: string, sender: FakeSender, payload: unknown): unknown => {
	const handler = handlers.get(method);
	if (!handler) throw new Error(`missing handler: ${method}`);
	return handler({ sender }, payload);
};

const start = (sender: FakeSender, request: AiChatRequest): unknown =>
	call(AI_MAIN_METHODS.chatStart, sender, request);

const abort = (streamId: string): unknown =>
	call(AI_MAIN_METHODS.chatAbort, makeSender(), streamId);

const test = (config: AiChatConfig): Promise<{ ok: boolean; message: string }> =>
	call(AI_MAIN_METHODS.chatTest, makeSender(), { config }) as Promise<{
		ok: boolean;
		message: string;
	}>;

const eventsOf = (sender: FakeSender, event: string): SentEvent[] =>
	sent.filter((item) => item.sender === sender && item.event === event);

beforeEach(() => {
	handlers.clear();
	sent.length = 0;
	activate(ctx);
	vi.unstubAllGlobals();
});

describe('builtin/ai/main/chat', () => {
	it('解析 SSE 增量并广播 delta / done', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () =>
				sseResponse([
					'data: {"choices":[{"delta":{"content":"你好"}}]}\n\n',
					'data: {"choices":[{"delta":{"content":"世界"}}],"usage":{"total_tokens":3}}\n\n',
					'data: [DONE]\n\n'
				])
			)
		);
		const sender = makeSender();
		start(sender, makeRequest());

		await vi.waitFor(() => {
			expect(eventsOf(sender, AI_MAIN_EVENTS.done)).toHaveLength(1);
		});
		const deltas = eventsOf(sender, AI_MAIN_EVENTS.delta).map((item) => item.payload.text);
		expect(deltas).toEqual(['你好', '世界']);
		const done = eventsOf(sender, AI_MAIN_EVENTS.done)[0];
		expect(done.payload.streamId).toBe('stream-1');
	});

	it('HTTP 错误广播错误码', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => ({
				ok: false,
				status: 401,
				statusText: 'Unauthorized',
				headers: { get: () => 'application/json' },
				text: async () => 'bad key',
				json: async () => ({})
			}))
		);
		const sender = makeSender();
		start(sender, makeRequest());

		await vi.waitFor(() => {
			expect(eventsOf(sender, AI_MAIN_EVENTS.error)).toHaveLength(1);
		});
		const error = eventsOf(sender, AI_MAIN_EVENTS.error)[0];
		expect(error.payload.code).toBe('http-401');
		expect(String(error.payload.message)).toContain('bad key');
	});

	it('非流式 JSON 响应也能产出文本', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => ({
				ok: true,
				status: 200,
				statusText: 'OK',
				headers: { get: () => 'application/json' },
				body: null,
				text: async () => '',
				json: async () => ({ choices: [{ message: { content: '完整回答' } }] })
			}))
		);
		const sender = makeSender();
		start(sender, makeRequest());

		await vi.waitFor(() => {
			expect(eventsOf(sender, AI_MAIN_EVENTS.done)).toHaveLength(1);
		});
		const delta = eventsOf(sender, AI_MAIN_EVENTS.delta)[0];
		expect(delta.payload.text).toBe('完整回答');
	});

	it('缺少接口地址时直接报配置错误', async () => {
		const sender = makeSender();
		start(sender, makeRequest({ config: { ...makeRequest().config, baseUrl: '' } }));
		const error = eventsOf(sender, AI_MAIN_EVENTS.error)[0];
		expect(error.payload.code).toBe('config');
	});

	it('abort 后广播 aborted 的 done', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(
				(_url: string, init: { signal?: AbortSignal }) =>
					new Promise((_resolve, reject) => {
						init.signal?.addEventListener('abort', () => {
							reject(new Error('aborted'));
						});
					})
			)
		);
		const sender = makeSender();
		start(sender, makeRequest());
		await vi.waitFor(() => {
			expect(abort('stream-1')).toBe(true);
		});
		await vi.waitFor(() => {
			const done = eventsOf(sender, AI_MAIN_EVENTS.done)[0];
			expect(done?.payload.aborted).toBe(true);
		});
	});

	it('关闭流式输出时请求体里 stream 为 false', async () => {
		const fetchMock = vi.fn(async (_url: string, _init: { body: string }) => ({
			ok: true,
			status: 200,
			statusText: 'OK',
			headers: { get: () => 'application/json' },
			body: null,
			text: async () => '',
			json: async () => ({ choices: [{ message: { content: 'ok' } }] })
		}));
		vi.stubGlobal('fetch', fetchMock);
		const sender = makeSender();
		start(sender, makeRequest({ config: { ...makeRequest().config, stream: false } }));

		await vi.waitFor(() => {
			expect(eventsOf(sender, AI_MAIN_EVENTS.done)).toHaveLength(1);
		});
		const init = fetchMock.mock.calls[0][1] as { body: string };
		expect(JSON.parse(init.body).stream).toBe(false);
	});

	it('测试连接成功与失败', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => ({
				ok: true,
				status: 200,
				headers: { get: () => 'application/json' },
				json: async () => ({}),
				text: async () => ''
			}))
		);
		expect(await test(makeRequest().config)).toEqual({ ok: true, message: '' });

		vi.stubGlobal(
			'fetch',
			vi.fn(async () => ({
				ok: false,
				status: 403,
				headers: { get: () => 'application/json' },
				json: async () => ({}),
				text: async () => 'forbidden'
			}))
		);
		const failed = await test(makeRequest().config);
		expect(failed.ok).toBe(false);
		expect(failed.message).toContain('403');
	});

	it('测试连接：空地址与网络异常直接返回失败', async () => {
		expect(await test({ ...makeRequest().config, baseUrl: '' })).toEqual({
			ok: false,
			message: 'baseUrl is empty'
		});

		vi.stubGlobal(
			'fetch',
			vi.fn(async () => {
				throw new Error('boom');
			})
		);
		expect(await test(makeRequest().config)).toEqual({ ok: false, message: 'boom' });
	});

	it('缺少 streamId 时不启动请求', () => {
		const sender = makeSender();
		const result = start(sender, makeRequest({ streamId: '' }));
		expect(result).toEqual({ streamId: '' });
		expect(sent).toHaveLength(0);
	});

	it('思考等级非 off 时请求体携带 reasoning_effort', async () => {
		const fetchMock = vi.fn(async (_url: string, _init: { body: string }) => ({
			ok: true,
			status: 200,
			headers: { get: () => 'application/json' },
			body: null,
			text: async () => '',
			json: async () => ({ choices: [{ message: { content: 'ok' } }] })
		}));
		vi.stubGlobal('fetch', fetchMock);
		const sender = makeSender();
		start(
			sender,
			makeRequest({ config: { ...makeRequest().config, reasoningEffort: 'high' } })
		);
		await vi.waitFor(() => {
			expect(eventsOf(sender, AI_MAIN_EVENTS.done)).toHaveLength(1);
		});
		expect(JSON.parse(fetchMock.mock.calls[0][1].body).reasoning_effort).toBe('high');

		const offMock = vi.fn(async (_url: string, _init: { body: string }) => ({
			ok: true,
			status: 200,
			headers: { get: () => 'application/json' },
			body: null,
			text: async () => '',
			json: async () => ({ choices: [{ message: { content: 'ok' } }] })
		}));
		vi.stubGlobal('fetch', offMock);
		start(
			sender,
			makeRequest({
				streamId: 'stream-2',
				config: { ...makeRequest().config, reasoningEffort: 'off' }
			})
		);
		await vi.waitFor(() => {
			expect(offMock.mock.calls.length).toBeGreaterThan(0);
		});
		expect(JSON.parse(offMock.mock.calls[0][1].body).reasoning_effort).toBeUndefined();
	});
});
