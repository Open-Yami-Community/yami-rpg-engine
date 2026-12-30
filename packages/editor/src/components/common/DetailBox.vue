<template>
	<YMDetailBox ref="ym" :open="props.open" :id="props.id" @toggle="onToggle">
		<slot />
	</YMDetailBox>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { YMDetailBox } from '@open-yami/ui-kit';

interface DetailBoxElement extends HTMLElement {
	toggle(): void;
	open(): void;
	close(): void;
}

interface Props {
	id?: string;
	open?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
	open: false
});

const emit = defineEmits<{
	toggle: [value: string];
}>();

const ym = ref<{ root: HTMLElement | null; toggle(): void; open(): void; close(): void } | null>(
	null
);
const root = computed<HTMLElement | null>(() => ym.value?.root ?? null);

const toggle = (): void => ym.value?.toggle();
const open = (): void => ym.value?.open();
const close = (): void => ym.value?.close();

const onToggle = (value: string): void => {
	emit('toggle', value);
};

defineExpose({ toggle, open, close, root });

onMounted(() => {
	const el = root.value as DetailBoxElement | null;
	if (!el) return;
	const define = (key: string, value: unknown): void => {
		Object.defineProperty(el, key, {
			value,
			writable: true,
			configurable: true,
			enumerable: false
		});
	};
	define('toggle', toggle);
	define('close', close);
});
</script>
