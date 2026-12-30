<template>
	<YMSliderBox
		ref="ym"
		:model-value="props.modelValue"
		:min="props.min"
		:max="props.max"
		:step="props.step"
		:hotkey="props.hotkey"
		:active-wheel="props.activeWheel"
		:disabled="isDisabled"
		:id="props.id"
		:label="props.label"
		@input="onInput"
		@focus="onInputFocus"
		@blur="onInputBlur"
		@pointerdown="focusInput"
	/>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { YMSliderBox } from '@open-yami/ui-kit';

interface Props {
	id?: string;
	modelValue?: number | string;
	min?: number | string;
	max?: number | string;
	step?: number | string;
	hotkey?: string;
	activeWheel?: boolean;
	disabled?: boolean;
	label?: string;
}

const props = withDefaults(defineProps<Props>(), {
	modelValue: 0,
	min: '0',
	max: '0',
	step: '1',
	hotkey: '',
	activeWheel: false,
	disabled: false,
	label: ''
});

const emit = defineEmits<{
	'update:modelValue': [value: number];
	input: [value: number];
	focus: [event: FocusEvent];
	blur: [event: FocusEvent];
}>();

const isDisabled = ref(props.disabled);

const ym = ref<{
	root: HTMLElement | null;
	bar: HTMLElement | null;
	filler: HTMLElement | null;
	input: HTMLInputElement | null;
	read(): number;
	write(value: number | string): void;
	updateFiller(): void;
} | null>(null);
const root = computed<HTMLElement | null>(() => ym.value?.root ?? null);
const input = computed<HTMLInputElement | null>(() => ym.value?.input ?? null);

const write = (value: number | string): void => {
	ym.value?.write(value);
	emit('update:modelValue', ym.value?.read() ?? 0);
};

const read = (): number => ym.value?.read() ?? 0;

const updateFiller = (): void => ym.value?.updateFiller();

const focusInput = (): void => {
	input.value?.focus();
};

const onInputFocus = (event: FocusEvent): void => {
	emit('focus', event);
	root.value?.dispatchEvent(new FocusEvent('focus'));
};

const onInputBlur = (event: FocusEvent): void => {
	emit('blur', event);
	root.value?.dispatchEvent(new FocusEvent('blur'));
};

let syncTarget: HTMLElement | null = null;

const enable = (): void => {
	isDisabled.value = false;
};

const disable = (): void => {
	isDisabled.value = true;
};

const synchronize = (target: { root?: HTMLElement | null } | null): void => {
	syncTarget = target?.root ?? null;
};

const syncFocus = (): void => {
	if (syncTarget instanceof HTMLElement) {
		syncTarget.dispatchEvent(new FocusEvent('focus'));
	}
};

const syncBlur = (): void => {
	if (syncTarget instanceof HTMLElement) {
		syncTarget.dispatchEvent(new FocusEvent('blur'));
	}
};

const getSyncTarget = (): HTMLElement | null => syncTarget;

const onInput = (value: number): void => {
	emit('update:modelValue', value);
	emit('input', value);
};

defineExpose({
	read,
	write,
	enable,
	disable,
	updateFiller,
	synchronize,
	syncFocus,
	syncBlur,
	getSyncTarget,
	root,
	input
});

watch(
	() => props.disabled,
	(val) => (val ? disable() : enable())
);

onMounted(() => {
	if (props.disabled) disable();
});
</script>
