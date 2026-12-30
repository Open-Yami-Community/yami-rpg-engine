<template>
	<YMSwitchItem
		ref="ym"
		:model-value="dataValue"
		:length="props.length"
		:disabled="isDisabled"
		:id="props.id"
		@update:model-value="input"
	/>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { YMSwitchItem } from '@open-yami/ui-kit';

interface Props {
	id?: string;
	length?: number;
	modelValue?: number;
	disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
	length: 1,
	modelValue: 0,
	disabled: false
});

const emit = defineEmits<{
	'update:modelValue': [value: number];
	input: [value: number];
}>();

const dataValue = ref(props.modelValue % props.length);
const isDisabled = ref(props.disabled);
const ym = ref<{ root: HTMLElement | null } | null>(null);
const root = computed<HTMLElement | null>(() => ym.value?.root ?? null);

const read = (): number => dataValue.value;

const write = (value: number): void => {
	dataValue.value = value % props.length;
};

const update = (): void => {};

const input = (value: number): void => {
	dataValue.value = value % props.length;
	emit('update:modelValue', dataValue.value);
	emit('input', dataValue.value);
};

defineExpose({ read, write, update, root });

watch(
	() => props.modelValue,
	(val) => write(val)
);
watch(
	() => props.disabled,
	(val) => (isDisabled.value = val)
);
</script>
