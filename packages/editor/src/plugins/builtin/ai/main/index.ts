import type { PluginMainContext } from '../../../../../main/plugin-ipc.ts';
import { AI_MAIN_METHODS, AI_PLUGIN_ID } from '../constants.ts';
import type { AiChatConfig, AiChatRequest } from '../ipc/api.ts';
import { createAiChatService } from './chat.ts';

export const pluginId = AI_PLUGIN_ID;

export function activate(ctx: PluginMainContext): void {
	const service = createAiChatService((target, event, payload) =>
		ctx.emit(target, event, payload)
	);
	ctx.handle(AI_MAIN_METHODS.chatStart, (event, payload) =>
		service.start(event.sender, payload as AiChatRequest)
	);
	ctx.handle(AI_MAIN_METHODS.chatAbort, (_event, payload) => service.abort(payload as string));
	ctx.handle(AI_MAIN_METHODS.chatTest, (_event, payload) =>
		service.test((payload as { config: AiChatConfig }).config)
	);
}
