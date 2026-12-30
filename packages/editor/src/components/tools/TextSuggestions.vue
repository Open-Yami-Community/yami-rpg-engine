<template>
	<TreeList
		id="text-suggestions"
		:ref="bind('suggestions')"
		class="hidden"
		:node-icon-renderer="nodeIconRenderer"
		@pointerdown="onListPointerdown"
		@update="onListUpdate"
		@open="onListOpen"
	/>
</template>

<script setup lang="ts">
import { h, onMounted, onUnmounted, type VNode } from 'vue';
import TreeList from '@app/components/common/TreeList.vue';
import { textSuggestionNodes } from '@app/composables/suggestion-nodes';
import { TextSuggestion } from '@app/commands/text-tip.ts';

const nodeIconRenderer = (item: unknown): VNode[] => {
	const node = item as { icon?: string };
	if (!node.icon) return [];
	return [h('span', { class: ['node-icon', node.icon] })];
};

const { bind, dispose } = textSuggestionNodes.scoped();
onUnmounted(dispose);

const onListPointerdown = (event: Event) => {
	if (TextSuggestion.list) {
		TextSuggestion.listPointerdown?.call(TextSuggestion.list as never, event);
	}
};
const onListUpdate = (event: Event) => {
	if (TextSuggestion.list) {
		TextSuggestion.listUpdate?.call(TextSuggestion.list as never, event);
	}
};
const onListOpen = (event: Event) => {
	if (TextSuggestion.list) {
		TextSuggestion.listOpen?.call(TextSuggestion.list as never, event as never);
	}
};

onMounted(() => {});
</script>

<style lang="scss">
#text-suggestions {
	display: block;
	position: fixed;
	margin-left: var(--1dpx);

	background-color: var(--suggestion-widget-background);
	outline: var(--window-outline);
	pointer-events: visible;
}
</style>
