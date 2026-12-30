<template>
	<TreeList
		id="command-suggestions"
		:ref="bind('suggestions')"
		class="hidden"
		:node-extras="nodeExtras"
		:node-icon-renderer="nodeIconRenderer"
		@keydown="onListKeydown"
		@pointerdown="onListPointerdown"
		@update="onListUpdate"
		@open="onListOpen"
	/>
</template>

<script setup lang="ts">
import { h, onMounted, onUnmounted, type VNode } from 'vue';
import { getLocalStore } from '@app/stores/local';
import { commandSuggestionNodes } from '@app/composables/suggestion-nodes';
import { CommandSuggestion } from '@app/commands/command-tip.ts';
import TreeList from '@app/components/common/TreeList.vue';

const local = getLocalStore();

const nodeIconRenderer = (item: unknown): VNode[] => {
	const node = item as { class?: string };
	return [
		h('span', {
			class: [
				'node-icon',
				node.class === 'folder' ? 'icon-folder' : `icon-command ${node.class ?? ''}`
			]
		})
	];
};

const nodeExtras = (item: unknown): VNode[] => {
	const node = item as { class?: string; value?: string; keywords?: string };
	const nodes: VNode[] = [];
	if (node.class !== 'folder' && !local.language.startsWith('en')) {
		const string = node.class === 'custom' ? (node.keywords ?? node.value) : node.value;
		if (string) {
			nodes.push(
				h(
					'div',
					{ class: 'command-suggestion-comment text' },
					string.charAt(0).toUpperCase() + string.slice(1)
				)
			);
		}
	}
	return nodes;
};

const { bind, dispose } = commandSuggestionNodes.scoped();
onUnmounted(dispose);

const onListKeydown = (event: KeyboardEvent) => {
	if (CommandSuggestion.list) {
		CommandSuggestion.listKeydown?.call(CommandSuggestion.list as never, event);
	}
};
const onListPointerdown = (event: PointerEvent) => {
	if (CommandSuggestion.list) {
		CommandSuggestion.listPointerdown?.call(CommandSuggestion.list as never, event);
	}
};
const onListUpdate = (event: Event) => {
	if (CommandSuggestion.list) {
		CommandSuggestion.listUpdate?.call(CommandSuggestion.list as never, event);
	}
};
const onListOpen = (event: Event) => {
	if (CommandSuggestion.list) {
		CommandSuggestion.listOpen?.call(CommandSuggestion.list as never, event as never);
	}
};

onMounted(() => {});
</script>

<style lang="scss">
/* 列表窗口自己的定位（固定定位 + 宽度）：样式留在这里，不依赖懒加载的 Command.vue。 */
#command-suggestions {
	display: block;
	position: fixed;
	margin-left: var(--1dpx);
	width: calc(400px - var(--2dpx));

	background-color: var(--suggestion-widget-background);
	outline: var(--window-outline);
	pointer-events: visible;
}
</style>
