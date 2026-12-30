<template>
	<YMCommonList
		ref="ym"
		:id="props.id"
		@keydown="emit('keydown', $event)"
		@doubleclick="emit('doubleclick', $event)"
		@write="onWrite"
		@select="onSelect"
		@popup="onPopup"
		@pointerdown="onPointerdown"
	/>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { YMCommonList } from '@open-yami/ui-kit';
import { handleDraggingScrollbarPointerdown } from '@app/utils/element-utils';

interface Props {
	id?: string;
}

const props = withDefaults(defineProps<Props>(), { id: '' });

const emit = defineEmits<{
	write: [value: unknown];
	select: [value: unknown];
	popup: [value: unknown, clientX: number, clientY: number];
	keydown: [event: KeyboardEvent];
	doubleclick: [event: MouseEvent];
}>();

const ym = ref<{
	root: HTMLElement | null;
	read(): unknown;
	write(value: unknown): void;
	reload(): HTMLElement;
	appendItem(item: { value: unknown; text: string; count?: number; comment?: boolean }): void;
	updateItem(index: number, patch: { text?: string; count?: number; comment?: boolean }): void;
	update(): void;
	resize(): void;
	updateHeadAndFoot(): void;
	updateOnResize(element?: HTMLElement): void;
	select(index: number): void;
	unselect(): void;
	scrollToItem(index: number): void;
	selectRelative(direction: 'up' | 'down'): void;
	clearElements(start: number): void;
	clear(): HTMLElement;
} | null>(null);
const root = computed<HTMLElement | null>(() => ym.value?.root ?? null);

const read = (): unknown => ym.value?.read();
const write = (value: unknown): void => ym.value?.write(value);
const reload = (): HTMLElement => ym.value?.reload() as HTMLElement;
const appendItem = (item: {
	value: unknown;
	text: string;
	count?: number;
	comment?: boolean;
}): void => ym.value?.appendItem(item);
const updateItem = (
	index: number,
	patch: { text?: string; count?: number; comment?: boolean }
): void => ym.value?.updateItem(index, patch);
const update = (): void => ym.value?.update();
const resize = (): void => ym.value?.resize();
const updateHeadAndFoot = (): void => ym.value?.updateHeadAndFoot();
const updateOnResize = (element?: HTMLElement): void => ym.value?.updateOnResize(element);
const select = (index: number): void => ym.value?.select(index);
const unselect = (): void => ym.value?.unselect();
const scrollToItem = (index: number): void => ym.value?.scrollToItem(index);
const selectRelative = (direction: 'up' | 'down'): void => ym.value?.selectRelative(direction);
const clearElements = (start: number): void => ym.value?.clearElements(start);
const clear = (): HTMLElement => ym.value?.clear() as HTMLElement;

defineExpose({
	read,
	write,
	reload,
	appendItem,
	updateItem,
	update,
	resize,
	updateHeadAndFoot,
	updateOnResize,
	select,
	unselect,
	scrollToItem,
	selectRelative,
	clearElements,
	clear,
	root
});

const onWrite = (value: unknown) => {
	emit('write', value);
};

const onSelect = (value: unknown) => {
	emit('select', value);
};

const onPopup = (value: unknown, clientX: number, clientY: number) => {
	emit('popup', value, clientX, clientY);
};

const onPointerdown = (event: PointerEvent) => {
	if (root.value) handleDraggingScrollbarPointerdown(root.value, event as never);
};

onMounted(() => {
	// 包装层只托管 DOM（tabindex / 拖动滚动条）；方法一律转给 YMCommonList 实例
	const el = root.value;
	if (!el) return;
	el.tabIndex = 0;
});
</script>
