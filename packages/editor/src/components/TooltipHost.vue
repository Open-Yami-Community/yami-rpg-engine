<template>
	<div
		id="tooltip"
		ref="root"
		:class="{ open: tooltip.open }"
		:style="{ left, top }"
		@pointerleave="closeTooltip"
	>
		<template v-for="(token, index) in tokens" :key="index">
			<b v-if="token.kind === 'bold'">{{ token.text }}</b>
			<div v-else-if="token.kind === 'line'" class="tooltip-line" />
			<template v-else>{{ token.text }}</template>
		</template>
	</div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { closeTooltip } from '@app/utils/element-utils';
import { getTooltipStore } from '@app/stores/tooltip';

interface TooltipToken {
	kind: 'text' | 'bold' | 'line';
	text?: string;
}

const tooltip = getTooltipStore();
const root = ref<HTMLElement | null>(null);
const left = ref('0px');
const top = ref('0px');

const tokens = computed<TooltipToken[]>(() => {
	const nodes: TooltipToken[] = [];
	const pattern = /<b>([\s\S]*?)<\/b>|<tooltip-line><\/tooltip-line>/g;
	let index = 0;
	let match: RegExpExecArray | null;
	const content = tooltip.content;
	while ((match = pattern.exec(content)) !== null) {
		if (match.index > index) {
			nodes.push({ kind: 'text', text: content.slice(index, match.index) });
		}
		if (match[0].startsWith('<b>')) {
			nodes.push({ kind: 'bold', text: match[0].slice(3, -4) });
		} else {
			nodes.push({ kind: 'line' });
		}
		index = pattern.lastIndex;
	}
	if (index < content.length) {
		nodes.push({ kind: 'text', text: content.slice(index) });
	}
	return nodes;
});

const updatePosition = (): void => {
	const element = root.value;
	if (!element) return;
	const { width, height } = element.getBoundingClientRect();
	left.value = `${Math.max(0, Math.min(tooltip.clientX + 10, window.innerWidth - width))}px`;
	top.value = `${Math.max(0, Math.min(tooltip.clientY + 15, window.innerHeight - height))}px`;
};

watch(
	() => [tooltip.open, tooltip.content, tooltip.clientX, tooltip.clientY] as const,
	async () => {
		if (!tooltip.open) return;
		await nextTick();
		updatePosition();
	}
);
</script>
