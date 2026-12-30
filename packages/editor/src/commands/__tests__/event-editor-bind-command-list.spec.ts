import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventEditor } from '@app/commands/event-editor';
import '@app/commands/event-editor-initialize.ts';
import { eventEditorNodes } from '@app/composables/editor-window-nodes';

describe('EventEditor.bindCommandList', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('补绑记录命令列表句柄，重复调用不抛错（change 由 Event.vue 模板接管）', () => {
		const el = document.createElement('div');
		el.id = 'event-commands';
		document.body.appendChild(el);
		eventEditorNodes.set('commands', el);

		EventEditor.commandListChange = vi.fn() as never;
		EventEditor.commandListUpdate = vi.fn() as never;
		EventEditor.commandListScroll = vi.fn() as never;

		EventEditor.bindCommandList!();
		EventEditor.bindCommandList!();

		expect(EventEditor.commandList).toBe(el);
	});
});
