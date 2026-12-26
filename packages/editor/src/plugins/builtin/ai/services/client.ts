import { invokePluginMain, onPluginMainEvent } from '@app/services/ipc/plugin-ipc.ts';
import { AI_MAIN_EVENTS, AI_MAIN_METHODS, AI_PLUGIN_ID } from '../constants.ts';
import type {
	AiChatConfig,
	AiChatMessage,
	AiStreamDelta,
	AiStreamDone,
	AiStreamError
} from '../ipc/api.ts';

export interface ChatHandlers {
	onDelta?: (text: string) => void;
	onDone?: (payload: AiStreamDone) => void;
	onError?: (error: AiStreamError) => void;
}

export interface ChatSession {
	streamId: string;
	abort: () => void;
}

let counter = 0;

export function startChat(
	config: AiChatConfig,
	messages: AiChatMessage[],
	handlers: ChatHandlers
): ChatSession {
	const streamId = `ai-${Date.now()}-${++counter}`;
	let finished = false;
	const cleanups: Array<() => void> = [];

	const cleanup = (): void => {
		for (const dispose of cleanups.splice(0)) dispose();
	};

	const handleDone = (payload: unknown): void => {
		const data = payload as AiStreamDone;
		if (!data || data.streamId !== streamId) return;
		finished = true;
		cleanup();
		handlers.onDone?.(data);
	};

	const handleDelta = (payload: unknown): void => {
		const data = payload as AiStreamDelta;
		if (!data || data.streamId !== streamId) return;
		handlers.onDelta?.(data.text);
	};

	const handleError = (payload: unknown): void => {
		const data = payload as AiStreamError;
		if (!data || data.streamId !== streamId) return;
		finished = true;
		cleanup();
		handlers.onError?.(data);
	};

	cleanups.push(
		onPluginMainEvent(AI_PLUGIN_ID, AI_MAIN_EVENTS.delta, handleDelta),
		onPluginMainEvent(AI_PLUGIN_ID, AI_MAIN_EVENTS.done, handleDone),
		onPluginMainEvent(AI_PLUGIN_ID, AI_MAIN_EVENTS.error, handleError)
	);

	void invokePluginMain(AI_PLUGIN_ID, AI_MAIN_METHODS.chatStart, {
		streamId,
		config,
		messages
	}).catch((error: unknown) => {
		if (finished) return;
		finished = true;
		cleanup();
		handlers.onError?.({
			streamId,
			code: 'invoke',
			message: (error as Error)?.message ?? 'request failed'
		});
	});

	return {
		streamId,
		abort: (): void => {
			if (finished) return;
			finished = true;
			cleanup();
			void invokePluginMain(AI_PLUGIN_ID, AI_MAIN_METHODS.chatAbort, streamId);
		}
	};
}
