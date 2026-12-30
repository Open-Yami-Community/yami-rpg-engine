<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { addElementListener, dispatchTextInputEvent } from '@ui-kit/utils/dom';

interface Props {
	id?: string;
	modelValue?: string;
	disabled?: boolean;
	label?: string;
}

const props = withDefaults(defineProps<Props>(), {
	modelValue: '',
	disabled: false,
	label: ''
});

const emit = defineEmits<{
	'update:modelValue': [value: string];
	input: [value: string];
	focus: [event: FocusEvent];
	blur: [event: FocusEvent];
	pointerdown: [event: PointerEvent];
}>();

const root = ref<HTMLElement | null>(null);
const inputEl = ref<HTMLTextAreaElement | null>(null);

const state = {
	focusEventEnabled: false,
	blurEventEnabled: false
};

let inputtingTimer: ReturnType<typeof setTimeout> | null = null;

const read = (): string => inputEl.value?.value ?? '';

const dispatchTextEvent = (event: Event): void => {
	dispatchTextInputEvent(event.target, event.type as never, event);
};
const write = (value: string): void => {
	const el = inputEl.value;
	if (!el) return;
	el.value = value;
	(el as HTMLTextAreaElement & { history?: { reset(): void } }).history?.reset();
};
const insert = (value: string): void => {
	const el = inputEl.value;
	if (!el) return;
	el.dispatchEvent(
		new InputEvent('beforeinput', {
			inputType: 'insertFromPaste',
			data: value,
			bubbles: true
		})
	);
	document.execCommand('insertText', false, value);
};
const enable = (): void => {
	const el = root.value;
	if (!el) return;
	el.classList.remove('disabled');
	for (const child of Array.from(el.children)) {
		(child as HTMLElement).style.display = '';
	}
};
const disable = (): void => {
	const el = root.value;
	if (!el) return;
	el.classList.add('disabled');
	for (const child of Array.from(el.children)) {
		(child as HTMLElement).style.display = 'none';
	}
};
const getFocus = (mode: string): void => {
	const el = inputEl.value;
	if (!el) return;
	setTimeout(() => {
		el.focus();
		switch (mode) {
			case 'all':
				el.select();
				el.scrollLeft = 0;
				break;
			case 'end':
				if (typeof el.selectionStart === 'number') {
					el.setSelectionRange(el.value.length, el.value.length);
					el.scrollLeft = el.scrollWidth;
				}
				break;
		}
	});
};
const on = (
	type: string,
	listener: (event: Event) => void,
	options?: boolean | AddEventListenerOptions
): void => {
	const el = root.value;
	if (!el) return;
	addElementListener(el, type, listener, options);
	switch (type) {
		case 'focus':
			state.focusEventEnabled = true;
			break;
		case 'blur':
			state.blurEventEnabled = true;
			break;
	}
};

const markInputting = (): void => {
	const el = root.value;
	if (!el) return;
	if (inputtingTimer !== null) {
		clearTimeout(inputtingTimer);
	}
	inputtingTimer = setTimeout(() => {
		el.classList.remove('inputting');
		inputtingTimer = null;
	}, 300);
	el.classList.add('inputting');
};

const inputKeydown = (event: KeyboardEvent): void => {
	const cmdOrCtrlKey = event.ctrlKey || event.metaKey;
	switch (event.code) {
		case 'Enter':
		case 'NumpadEnter':
			if (!cmdOrCtrlKey) {
				event.stopPropagation();
			}
			break;
	}
	markInputting();
};

/** 输入事件处理器：同步值并向上 emit。 */
const onInput = (): void => {
	markInputting();
	const value = read();
	emit('update:modelValue', value);
	emit('input', value);
};

const onInputFocus = (event: FocusEvent): void => {
	if (state.focusEventEnabled) root.value?.dispatchEvent(new FocusEvent('focus'));
	emit('focus', event);
};
const onInputBlur = (event: FocusEvent): void => {
	if (state.blurEventEnabled) root.value?.dispatchEvent(new FocusEvent('blur'));
	emit('blur', event);
};

defineExpose({ read, write, insert, enable, disable, getFocus, on, input: inputEl, root });

watch(
	() => props.modelValue,
	(val) => {
		if (read() !== val) write(val);
	}
);
watch(
	() => props.disabled,
	(val) => (val ? disable() : enable())
);

onMounted(() => {
	const el = root.value;
	const input = inputEl.value;
	if (!el || !input) return;
	write(props.modelValue);
	if (props.disabled) disable();
});
</script>

<template>
	<div
		ref="root"
		class="text-area"
		:class="$style.box"
		:id="props.id"
		@keydown="dispatchTextEvent"
		@keyup="dispatchTextEvent"
		@pointerdown="dispatchTextEvent"
		@pointerup="dispatchTextEvent"
	>
		<textarea
			ref="inputEl"
			class="text-area-input"
			:class="$style.input"
			:aria-label="props.label || undefined"
			@keydown="inputKeydown"
			@input="onInput"
			@focus="onInputFocus"
			@blur="onInputBlur"
			@pointerdown="emit('pointerdown', $event)"
		/>
	</div>
</template>

<style module lang="scss">
.box {
	display: block;
}

.input {
	width: 100%;
}

:global(:where(.text-area)) {
	display: block;
	position: relative;
	background-color: var(--input-background);
	border-top: var(--input-border-dark);
	border-left: var(--input-border-light);
	border-right: var(--input-border-light);
	border-bottom: var(--input-border-light);
	border-radius: 2px;
}

:global(:where(.text-area.disabled)) {
	pointer-events: none;
	background-color: var(--input-background-disabled);
}

:global(:where(.text-area:focus-within)) {
	border-color: var(--input-border-color-focus);
}

:global(:where(.text-area > textarea)) {
	display: block;
	position: absolute;
	margin: 0;
	padding: 4px;
	width: 100%;
	height: 100%;
	font-size: 1em;
	font-family: var(--font-family-mono);
	overflow-x: hidden;
	overflow-y: auto;
	cursor: auto;
	resize: none;
	word-break: break-all;
	color: var(--text-color);
	background-color: transparent;
	border: none;
}

:global(:where(.text-area > textarea.inputting)) {
	margin-top: 4px;
	padding-top: 0;
	padding-bottom: 0;
	height: calc(100% - 8px);
}

:global(:where(.field-set > .text-area)) {
	position: absolute;
	width: 100%;
	height: 100%;
	background-color: transparent;
	border: none;
	border-radius: 0;
}

:global(:where(.field-set > .text-area > textarea)) {
	padding: 10px;
}

:global(:where(.field-set > .text-area > textarea.inputting)) {
	margin-top: 10px;
	height: calc(100% - 20px);
}
</style>
