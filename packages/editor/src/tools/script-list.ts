import { getListConfig, setTreeItemClass, treeOwnerListOf } from '@open-yami/ui-kit';
import { File } from '@app/file/file-system-core.ts';
import { getSelectorInstance } from '@app/stores/selector.ts';
import { getBrowserInstance, getBrowserStore } from '@app/stores/browser.ts';
import { addClass, hasClass, removeClass } from '@app/utils/element-utils';
import { elementDataOf } from '@app/utils/element-data';
import { Command } from '@app/commands/command-object.ts';
import { activeRuntimeScripts, runtimeScriptById } from '@app/plugins/runtime-bridge';
import { reconstructRuntimeScript } from '@app/plugins/runtime-meta';
import { openRuntimeScriptPicker } from '@app/composables/useRuntimeScriptPicker';
import { FileItem } from '@app/services/file-system/file-item.ts';
import { ParamHistory } from '@app/composables/useParamHistory';
import { h } from 'vue';
import { renderDetached } from '@app/utils/dom';

import { IUndoRedoHistory } from '@app/types/history.ts';
import { IScriptListInterface } from '@app/types/list-interface.ts';

interface ScriptData {
	id: string;
	enabled?: boolean;
	parameters?: Record<string, unknown>;
}

const createScriptData = (id = ''): ScriptData => ({
	id,
	enabled: true,
	parameters: {}
});

interface ScriptListItem {
	id: string;
	enabled?: boolean;
	element?: HTMLElement & {
		parentNode?: HTMLElement & { update: () => void };
	};
	scripts?: unknown[];
}

interface ScriptListTarget {
	save: () => void;
}

interface ScriptListElement extends HTMLElement {
	elements: HTMLElement[];
	read: () => ScriptListItem[];
	togglable?: boolean;
	contains(target: Node): boolean;
	object: { script: ScriptData | null };
	inserting?: boolean;
	focus: () => void;
	select: (n: number) => void;
	save: () => void;
	classList: DOMTokenList;
}

export type ScriptListEventType =
	| 'pointerdown'
	| 'pointerup'
	| 'dragenter'
	| 'dragleave'
	| 'dragover'
	| 'drop';

const listHandlers = new WeakMap<
	HTMLElement,
	Record<ScriptListEventType, (event: Event) => void>
>();

export function handleScriptListEvent(
	element: HTMLElement,
	type: ScriptListEventType,
	event: Event
): void {
	listHandlers.get(element)?.[type](event);
}

let pendingScriptClickElement: HTMLElement | null = null;

/** 能力对象带宿主元素；老调用方（树列表）直接传元素。DOM 语义（focus/contains）走宿主。 */
const hostOf = (target: unknown): HTMLElement =>
	(target as { root?: HTMLElement }).root ?? (target as HTMLElement);

export class ScriptListInterface implements IScriptListInterface {
	target!: (HTMLElement & { [k: string]: unknown }) | null;
	type!: string;
	filter!: string;
	script: ScriptData | null = null;
	editor: { target?: ScriptListItem | null } | null = null;
	owner: { history?: unknown } | null = null;
	history: IUndoRedoHistory | null = null;

	constructor(editor?: { target?: ScriptListItem | null }, owner?: unknown) {
		this.editor = editor ?? null;
		this.owner = owner ?? null;
	}

	initialize(list: ScriptListElement & HTMLElement): void {
		getListConfig(list).togglable = true;
		this.target = null;
		this.script = null;
		this.filter = 'script';
		this.type = 'script';

		const { editor, owner } = this;
		if (editor && owner) {
			this.history = new ParamHistory(editor, owner, list);
		}

		listHandlers.set(hostOf(list), {
			pointerdown: (event) => ScriptListInterface.listPointerdown(event as PointerEvent),
			pointerup: (event) => ScriptListInterface.listPointerup(event as PointerEvent),
			dragenter: (event) => ScriptListInterface.listDragenter.call(list, event),
			dragleave: (event) => ScriptListInterface.listDragleave.call(list, event),
			dragover: (event) => ScriptListInterface.listDragover.call(list, event),
			drop: (event) => ScriptListInterface.listDrop.call(list, event)
		});
	}

	parse(script: ScriptData): unknown[] {
		const runtimeScript = runtimeScriptById(script.id);
		Command.invalid = false;
		const scriptName = runtimeScript
			? (runtimeScript.title ?? runtimeScript.id)
			: Command.parseFileName(script.id);
		const scriptClass = runtimeScript
			? script.enabled
				? ''
				: 'weak'
			: Command.invalid
				? 'invalid'
				: script.enabled
					? ''
					: 'weak';
		const box = renderDetached(h('div', { class: 'box script-edit-button' }, '\uf044'));
		return [{ content: Command.removeTextTags(scriptName), class: scriptClass }, box];
	}

	update(list: ScriptListElement) {
		const items = list.read();
		const length = items.length;
		if (length !== 0) {
			const flags = {} as Record<string, boolean>;
			for (let i = length - 1; i >= 0; i--) {
				const { id } = items[i];
				if (flags[id]) {
					setTreeItemClass(items[i], 'weak', true);
				} else {
					flags[id] = true;
				}
			}
		}

		const item = this.editor?.target;
		if (item?.scripts === list.read()) {
			const owner = treeOwnerListOf(item) as { update?: () => void } | undefined;
			owner?.update?.();
		}
	}

	open(script: ScriptData = createScriptData()) {
		this.script = script;
		if (typeof document !== 'undefined' && activeRuntimeScripts().length > 0) {
			openRuntimeScriptPicker({
				onSelect: (scriptId) => this.input(scriptId),
				onChooseProjectFile: () => getSelectorInstance()?.open?.(this, false)
			});
			return;
		}
		getSelectorInstance()?.open?.(this, false);
	}

	save() {
		return this.script;
	}

	read() {
		return this.script!.id;
	}

	input(scriptId: string) {
		const changed = this.script!.id !== scriptId;
		this.script!.id = scriptId;
		if (runtimeScriptById(scriptId)) {
			if (changed) this.script!.parameters = {};
			this.script!.parameters ??= {};
			reconstructRuntimeScript(this.script!);
		}
		(this.target as (HTMLElement & ScriptListTarget) | null)!.save();
	}

	static listPointerdown(event: PointerEvent) {
		if (event.button === 0 && hasClass(event.target, 'box')) {
			pendingScriptClickElement = event.target as HTMLElement;
		}
	}

	static listPointerup(event: PointerEvent) {
		const element = pendingScriptClickElement;
		pendingScriptClickElement = null;
		if (!element?.contains(event.target as Node)) return;
		const el = element.parentNode as HTMLElement | null;
		if (el === null) return;
		const item =
			(el as { dataItem?: ScriptListItem }).dataItem ??
			elementDataOf<{ item?: ScriptListItem }>(el).item;
		const path = item ? File.getPath!(item.id) : undefined;
		if (path) getBrowserStore().openScript?.(path);
	}

	static listDragenter(this: ScriptListElement, event: Event) {
		return ScriptListInterface.listDragover.call(this, event as DragEvent);
	}

	static listDragleave(this: ScriptListElement, event: Event) {
		if (!hostOf(this).contains((event as DragEvent).relatedTarget as Node)) {
			removeClass(this, 'dragover');
		}
	}

	static listDragover(this: ScriptListElement, event: Event) {
		if (getBrowserInstance()?.dragging) {
			const file = getBrowserInstance()?.body?.activeFile;
			if (file instanceof FileItem && file.type === 'script') {
				(event as DragEvent).dataTransfer!.dropEffect = 'move';
				event.preventDefault();
				addClass(this, 'dragover');
			}
		}
	}

	static listDrop(this: ScriptListElement, _event: Event) {
		const file = getBrowserInstance()?.body?.activeFile;
		if (file instanceof FileItem) {
			const script = createScriptData();
			script.id = file.meta!.guid;
			if (runtimeScriptById(script.id)) reconstructRuntimeScript(script);
			this.object.script = script;
			this.inserting = true;
			hostOf(this).focus();
			this.select(Infinity);
			this.save();
			removeClass(this, 'dragover');
		}
	}
}
