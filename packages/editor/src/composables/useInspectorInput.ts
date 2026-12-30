import { Inspector } from '@app/inspector/inspector.ts';
import { controlApiOfElement } from '@app/utils/control-instance';
import { elementOf } from '@app/utils/element-utils';
interface InputEditor {
	target: unknown;
}

export type InputOwner = object;

interface InputBinding {
	kind: 'input' | 'slider';
	editor?: InputEditor;
	owner?: InputOwner;
	callback?: (data: Record<string, unknown>) => void;
}

const inputBindings = new WeakMap<Element, InputBinding>();

const rootElementOf = (target: unknown): HTMLElement | null => {
	if (target instanceof HTMLElement) return target;
	const el = elementOf(target);
	return el instanceof HTMLElement ? el : null;
};

const bindingRootOf = (target: EventTarget | null): HTMLElement | null => {
	let node = target instanceof Element ? target : null;
	while (node) {
		if (inputBindings.has(node)) return node as HTMLElement;
		node = node.parentElement;
	}
	return null;
};

const sliderSyncTargetOf = (root: HTMLElement): HTMLElement | null => {
	const api = controlApiOfElement(root) as { getSyncTarget?: () => HTMLElement | null } | null;
	return api?.getSyncTarget?.() ?? null;
};

export function focusInspectorControl(target: EventTarget | null, event: Event): void {
	const root = bindingRootOf(target);
	if (!root) return;
	const binding = inputBindings.get(root);
	if (!binding) return;
	if (binding.kind === 'slider') {
		Inspector.sliderFocus?.call(root, event);
		const syncTarget = sliderSyncTargetOf(root);
		if (syncTarget) Inspector.inputFocus?.call(syncTarget, event);
		return;
	}
	Inspector.inputFocus?.call(root, event);
}

export function blurInspectorControl(target: EventTarget | null, event: Event): void {
	const root = bindingRootOf(target);
	if (!root) return;
	let binding = inputBindings.get(root);
	if (!binding) return;
	let blurRoot: HTMLElement = root;
	if (binding.kind === 'slider') {
		Inspector.sliderBlur?.call(root, event);
		const syncTarget = sliderSyncTargetOf(root);
		if (!syncTarget) return;
		const targetBinding = inputBindings.get(syncTarget);
		if (!targetBinding || targetBinding.kind !== 'input') return;
		binding = targetBinding;
		blurRoot = syncTarget;
	}
	if (binding.kind !== 'input' || !binding.editor || !binding.owner) return;
	const blur = Inspector.inputBlur?.(binding.editor, binding.owner, binding.callback as never);
	blur?.call(blurRoot, event);
}

export function useInspectorInput() {
	const inputFocus = Inspector.inputFocus;
	const sliderFocus = Inspector.sliderFocus;

	const inputBlur = (
		editor: InputEditor,
		owner: InputOwner,
		callback?: (data: Record<string, unknown>) => void
	) => {
		if (!Inspector.inputBlur) {
			return () => {};
		}
		return Inspector.inputBlur(editor, owner, callback as never);
	};

	const sliderBlur = Inspector.sliderBlur;

	type Bindable = Element | object;
	type BindTarget = Bindable | null | undefined;

	function bindInput(
		elements: BindTarget[] | NodeListOf<Element>,
		editor: InputEditor,
		owner: InputOwner,
		callback?: (data: Record<string, unknown>) => void
	) {
		for (const target of elements as BindTarget[]) {
			if (target == null) continue;
			const root = rootElementOf(target);
			if (root) inputBindings.set(root, { kind: 'input', editor, owner, callback });
		}
	}

	function bindSliders(sliders: BindTarget[] | NodeListOf<Element>) {
		if (!sliderFocus || !sliderBlur) {
			return;
		}
		for (const target of sliders as BindTarget[]) {
			if (target == null) continue;
			const root = rootElementOf(target);
			if (root) inputBindings.set(root, { kind: 'slider' });
		}
	}

	return {
		inputFocus,
		inputBlur,
		sliderFocus,
		sliderBlur,
		bindInput,
		bindSliders
	};
}
