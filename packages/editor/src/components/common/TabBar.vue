<template>
	<YMTabBar
		ref="ym"
		:id="props.id"
		:update-app-region="updateAppRegion"
		@select="onSelect"
		@closed="onClosed"
		@popup="onPopup"
	/>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { YMTabBar } from '@open-yami/ui-kit';
import { getLazyWindow } from '@app/tools/window-registry';

const Title = getLazyWindow('title', () =>
	import('@app/tools/window-cluster').then((m) => m.Title)
);

interface Props {
	id?: string;
}

interface TabItemMeta {
	guid?: string;
	path?: string;
	[k: string]: unknown;
}

interface TabItemData {
	icon: string;
	name: string;
	meta?: TabItemMeta;
	type?: string;
	tab?: HTMLElement;
	[k: string]: unknown;
}

const props = withDefaults(defineProps<Props>(), { id: '' });

const emit = defineEmits<{
	select: [event: Event & { value?: TabItemData }];
	closed: [event: Event & { value?: TabItemData }];
	popup: [event: Event & { value?: TabItemData }];
}>();

const updateAppRegion = (): void => Title.updateAppRegion?.();

const ym = ref<{
	root: HTMLElement | null;
	read(): TabItemData | undefined;
	write(value: TabItemData | undefined): void;
	update(): void;
	parseTabName(item: TabItemData): string;
	select(item: TabItemData): void;
	unselect(): void;
	insert(item: TabItemData): void;
	close(item: TabItemData): void;
	closeByProperty(key: string, value: unknown): void;
	closeOtherTabs(item: TabItemData): void;
	closeTabsToTheRight(item: TabItemData): void;
	find(meta: TabItemMeta): TabItemData | undefined;
	clear(): void;
} | null>(null);

const root = computed<HTMLElement | null>(() => ym.value?.root ?? null);

const read = (): TabItemData | undefined => ym.value?.read();
const write = (value: TabItemData | undefined): void => ym.value?.write(value);
const update = (): void => ym.value?.update();
const parseTabName = (item: TabItemData): string => ym.value?.parseTabName(item) ?? '';
const select = (item: TabItemData): void => ym.value?.select(item);
const unselect = (): void => ym.value?.unselect();
const insert = (item: TabItemData): void => ym.value?.insert(item);
const close = (item: TabItemData): void => ym.value?.close(item);
const closeByProperty = (key: string, value: unknown): void =>
	ym.value?.closeByProperty(key, value);
const closeOtherTabs = (item: TabItemData): void => ym.value?.closeOtherTabs(item);
const closeTabsToTheRight = (item: TabItemData): void => ym.value?.closeTabsToTheRight(item);
const find = (meta: TabItemMeta): TabItemData | undefined => ym.value?.find(meta);
const clear = (): void => ym.value?.clear();

defineExpose({
	read,
	write,
	update,
	parseTabName,
	select,
	unselect,
	insert,
	close,
	closeByProperty,
	closeOtherTabs,
	closeTabsToTheRight,
	find,
	clear,
	root
});

const onSelect = (value: TabItemData | undefined): void => {
	const event = new Event('select') as Event & { value?: TabItemData };
	event.value = value;
	emit('select', event);
};

const onClosed = (closedItems: TabItemData[], lastValue: TabItemData | undefined): void => {
	const event = new Event('closed') as Event & {
		value?: TabItemData;
		closedItems: TabItemData[];
		lastValue?: TabItemData;
	};
	event.closedItems = closedItems;
	event.lastValue = lastValue;
	emit('closed', event);
};

const onPopup = (value: TabItemData | null, clientX: number, clientY: number): void => {
	const event = new Event('popup') as Event & {
		value?: TabItemData;
		clientX: number;
		clientY: number;
	};
	event.value = value ?? undefined;
	event.clientX = clientX;
	event.clientY = clientY;
	emit('popup', event);
};
</script>
