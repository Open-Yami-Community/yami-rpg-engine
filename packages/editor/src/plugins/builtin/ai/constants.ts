export const AI_PLUGIN_ID = 'open-yami.builtin.ai';

export const AI_MAIN_METHODS = {
	chatStart: 'chat.start',
	chatAbort: 'chat.abort',
	chatTest: 'chat.test'
} as const;

export const AI_MAIN_EVENTS = {
	delta: 'chat.delta',
	done: 'chat.done',
	error: 'chat.error'
} as const;
