<template>
	<YMTreeList
		ref="ym"
		:id="props.id"
		:padded="props.padded"
		:render-node-extras-content="props.nodeExtras"
		:render-node-icon-content="props.nodeIconRenderer"
		:row-class-name="props.nodeClass"
		@keydown="emit('keydown', $event)"
		@select="emit('select', $event as Event & { value?: unknown })"
		@record="emit('record', $event as Event & { value?: unknown })"
		@popup="emit('popup', $event as Event & { value?: unknown })"
		@open="emit('open', $event as Event & { value?: unknown })"
		@change="emit('change', $event as Event & { value?: unknown })"
		@update="emit('update', $event)"
	/>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue';
import type { VNode } from 'vue';
import { YMTreeList, type TreeRowClassChange } from '@open-yami/ui-kit';
import { treeListOf, type TreeListElement } from '@app/components/tree-list.ts';

interface Props {
	id?: string;
	padded?: boolean;
	nodeExtras?: (item: unknown) => VNode | VNode[] | null;
	nodeIconRenderer?: (item: unknown) => VNode | VNode[] | null;
	nodeClass?: (item: unknown) => TreeRowClassChange;
}

const props = withDefaults(defineProps<Props>(), {
	padded: false
});

const emit = defineEmits<{
	select: [event: Event & { value?: unknown }];
	record: [event: Event & { value?: unknown }];
	popup: [event: Event & { value?: unknown }];
	open: [event: Event & { value?: unknown }];
	change: [event: Event & { value?: unknown }];
	keydown: [event: KeyboardEvent];
	update: [event: Event];
}>();

const ym = ref<{ $el: HTMLElement | null } | null>(null);
const root = computed<HTMLElement | null>(() => ym.value?.$el ?? null);
const list = shallowRef<TreeListElement | null>(null);

defineExpose({ root, list });

onMounted(() => {
	const el = root.value;
	if (!el) return;
	const tree = treeListOf(el);
	if (!tree) return;
	list.value = tree;
});
</script>
