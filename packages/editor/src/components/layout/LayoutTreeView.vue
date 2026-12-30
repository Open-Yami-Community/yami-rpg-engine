<template>
	<component :is="'group'" v-if="node !== null" class="group" :class="splitClass">
		<template v-if="node.kind === 'split'">
			<LayoutTreeView
				v-for="child in node.children"
				:key="child.id"
				:node="child"
				:handlers="handlers"
			/>
		</template>
		<template v-else>
			<YMNavBar
				@write="onNavWrite"
				@pointerdown="onNavPointerdown"
				@dragstart="onNavDragstart"
				@dragend="onNavDragend"
				@dragenter="onNavDragenter"
				@dragleave="onNavDragleave"
				@drop="onNavDrop"
			/>
			<YMPageManager class="group-manager" />
		</template>
		<component :is="'group-border'" class="group-border" @pointerdown="onBorderPointerdown" />
		<component
			:is="'group-region'"
			v-if="dragging && node.kind !== 'split'"
			class="group-region"
			@dragleave="onRegionDragleave"
			@dragover="onRegionDragover"
			@drop="onNavDrop"
		/>
	</component>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { YMNavBar, YMPageManager } from '@open-yami/ui-kit';
import type { LayoutTreeNode } from '@app/engine/layout/layout-scheme';

interface LeafEventHandlers {
	navWrite?: (event: Event) => void;
	navPointerdown?: (event: Event) => void;
	navDragstart?: (event: Event) => void;
	navDragend?: (event: Event) => void;
	navDragenter?: (event: Event) => void;
	navDragleave?: (event: Event) => void;
	navDrop?: (event: Event) => void;
	regionDragleave?: (event: Event) => void;
	regionDragover?: (event: Event) => void;
	borderPointerdown?: (event: Event) => void;
	isDragging?: () => boolean;
}

interface Props {
	node: LayoutTreeNode | null;
	handlers?: LeafEventHandlers;
}

const props = withDefaults(defineProps<Props>(), { node: null, handlers: undefined });

const splitClass = computed(() => (props.node?.kind === 'split' ? props.node.split : ''));
const dragging = computed(() => props.handlers?.isDragging?.() ?? false);

const onNavWrite = (event: Event) => {
	props.handlers?.navWrite?.call(event.currentTarget as HTMLElement, event);
};
const onNavPointerdown = (event: Event) => {
	props.handlers?.navPointerdown?.call(event.currentTarget as HTMLElement, event);
};
const onNavDragstart = (event: Event) => {
	props.handlers?.navDragstart?.call(event.currentTarget as HTMLElement, event);
};
const onNavDragend = (event: Event) => {
	props.handlers?.navDragend?.call(event.currentTarget as HTMLElement, event);
};
const onBorderPointerdown = (event: Event) => {
	props.handlers?.borderPointerdown?.call(event.currentTarget as HTMLElement, event);
};
const onNavDragenter = (event: Event) => {
	props.handlers?.navDragenter?.call(event.currentTarget as HTMLElement, event);
};
const onNavDragleave = (event: Event) => {
	props.handlers?.navDragleave?.call(event.currentTarget as HTMLElement, event);
};
const onNavDrop = (event: Event) => {
	props.handlers?.navDrop?.call(event.currentTarget as HTMLElement, event);
};
const onRegionDragleave = (event: Event) => {
	props.handlers?.regionDragleave?.call(event.currentTarget as HTMLElement, event);
};
const onRegionDragover = (event: Event) => {
	props.handlers?.regionDragover?.call(event.currentTarget as HTMLElement, event);
};
</script>
