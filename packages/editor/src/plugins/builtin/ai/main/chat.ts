import type { WebContents } from 'electron';
import { AI_MAIN_EVENTS } from '../constants.ts';
import type {
	AiChatConfig,
	AiChatRequest,
	AiChatTestResult,
	AiStreamDelta,
	AiStreamDone,
	AiStreamError
} from '../ipc/api.ts';

export type AiMainEmit = (target: WebContents, event: string, payload?: unknown) => void;

const TIMEOUT_MS = 180_000;
const TEST_TIMEOUT_MS = 15_000;

const timeoutOf = (timeoutMs: number | undefined): number =>
	typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0
		? timeoutMs
		: TIMEOUT_MS;

const endpointOf = (baseUrl: string): string => {
	const base = baseUrl.trim().replace(/\/+$/, '');
	if (!base) return '';
	return base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
};

const sendDelta = (emit: AiMainEmit, target: WebContents, streamId: string, text: string): void =>
	emit(target, AI_MAIN_EVENTS.delta, { streamId, text } satisfies AiStreamDelta);

const sendDone = (emit: AiMainEmit, target: WebContents, payload: AiStreamDone): void =>
	emit(target, AI_MAIN_EVENTS.done, payload);

const sendError = (
	emit: AiMainEmit,
	target: WebContents,
	streamId: string,
	code: string,
	message: string
): void =>
	emit(target, AI_MAIN_EVENTS.error, {
		streamId,
		code,
		message
	} satisfies AiStreamError);

const readJsonContent = (payload: unknown): string => {
	const json = payload as {
		choices?: Array<{ message?: { content?: unknown } }>;
	} | null;
	const content = json?.choices?.[0]?.message?.content;
	return typeof content === 'string' ? content : '';
};

async function streamSse(
	emit: AiMainEmit,
	target: WebContents,
	request: AiChatRequest,
	response: Response
): Promise<{ usage?: unknown }> {
	const reader = response.body!.getReader();
	const decoder = new TextDecoder();
	let buffer = '';
	let usage: unknown;
	for (;;) {
		// oxlint-disable-next-line no-await-in-loop
		const { value, done } = await reader.read();
		if (done) break;
		buffer += decoder.decode(value, { stream: true });
		const lines = buffer.split('\n');
		buffer = lines.pop() ?? '';
		for (const line of lines) {
			const trimmed = line.trim();
			if (!trimmed.startsWith('data:')) continue;
			const payload = trimmed.slice(5).trim();
			if (!payload || payload === '[DONE]') continue;
			let json: unknown;
			try {
				json = JSON.parse(payload);
			} catch {
				continue;
			}
			const chunk = json as {
				choices?: Array<{ delta?: { content?: unknown } }>;
				usage?: unknown;
			};
			const text = chunk.choices?.[0]?.delta?.content;
			if (typeof text === 'string' && text) {
				sendDelta(emit, target, request.streamId, text);
			}
			if (chunk.usage) usage = chunk.usage;
		}
	}
	return { usage };
}

async function run(
	emit: AiMainEmit,
	target: WebContents,
	request: AiChatRequest,
	controllers: Map<string, AbortController>
): Promise<void> {
	const endpoint = endpointOf(request.config.baseUrl);
	if (!endpoint) {
		sendError(emit, target, request.streamId, 'config', 'baseUrl is empty');
		return;
	}
	const controller = new AbortController();
	controllers.set(request.streamId, controller);
	const timer = setTimeout(() => controller.abort(), timeoutOf(request.config.timeoutMs));
	const streaming = request.config.stream !== false;
	const payload: Record<string, unknown> = {
		model: request.config.model,
		messages: request.messages,
		temperature: request.config.temperature,
		max_tokens: request.config.maxTokens,
		stream: streaming
	};
	const effort = request.config.reasoningEffort;
	if (typeof effort === 'string' && effort.length > 0 && effort !== 'off') {
		payload.reasoning_effort = effort;
	}
	try {
		const response = await fetch(endpoint, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${request.config.apiKey}`
			},
			body: JSON.stringify(payload),
			signal: controller.signal
		});
		if (!response.ok) {
			const detail = await response.text().catch(() => '');
			sendError(
				emit,
				target,
				request.streamId,
				`http-${response.status}`,
				(detail || response.statusText || 'request failed').slice(0, 500)
			);
			return;
		}
		const contentType = response.headers.get('content-type') ?? '';
		if (!streaming || contentType.includes('application/json') || !response.body) {
			const json: unknown = await response.json();
			const text = readJsonContent(json);
			if (text) sendDelta(emit, target, request.streamId, text);
			sendDone(emit, target, { streamId: request.streamId });
			return;
		}
		const { usage } = await streamSse(emit, target, request, response);
		sendDone(emit, target, { streamId: request.streamId, usage });
	} catch (error) {
		if (controller.signal.aborted) {
			sendDone(emit, target, { streamId: request.streamId, aborted: true });
		} else {
			sendError(
				emit,
				target,
				request.streamId,
				'network',
				(error as Error).message || 'request failed'
			);
		}
	} finally {
		clearTimeout(timer);
		controllers.delete(request.streamId);
	}
}

async function testConnection(config: AiChatConfig): Promise<AiChatTestResult> {
	const endpoint = endpointOf(config.baseUrl);
	if (!endpoint) return { ok: false, message: 'baseUrl is empty' };
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), TEST_TIMEOUT_MS);
	try {
		const response = await fetch(endpoint, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${config.apiKey}`
			},
			body: JSON.stringify({
				model: config.model,
				messages: [{ role: 'user', content: 'ping' }],
				max_tokens: 1,
				stream: false
			}),
			signal: controller.signal
		});
		if (!response.ok) {
			const detail = await response.text().catch(() => '');
			return {
				ok: false,
				message: `HTTP ${response.status} ${detail}`.slice(0, 300).trim()
			};
		}
		await response.json().catch(() => null);
		return { ok: true, message: '' };
	} catch (error) {
		if (controller.signal.aborted) return { ok: false, message: 'timeout' };
		return { ok: false, message: (error as Error).message || 'request failed' };
	} finally {
		clearTimeout(timer);
	}
}

export function createAiChatService(emit: AiMainEmit) {
	const controllers = new Map<string, AbortController>();
	return {
		start(target: WebContents, request: AiChatRequest): { streamId: string } {
			if (!request?.streamId) return { streamId: '' };
			if (!controllers.has(request.streamId)) void run(emit, target, request, controllers);
			return { streamId: request.streamId };
		},
		abort(streamId: string): boolean {
			const controller = controllers.get(streamId);
			if (!controller) return false;
			controller.abort();
			return true;
		},
		test(config: AiChatConfig): Promise<AiChatTestResult> {
			return testConnection(config);
		}
	};
}
