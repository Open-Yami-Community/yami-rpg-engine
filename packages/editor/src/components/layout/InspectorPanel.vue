<template>
	<div
		class="page-frame"
		id="inspector"
		:class="{ 'has-plugin-sections': hasPluginSections }"
		:ref="bind('panel')"
		value="inspector"
		@focusin="onInputFocusIn"
		@focusout="onInputFocusOut"
	>
		<PageManager
			id="inspector-page-manager"
			:ref="bind('pageManager')"
			tabindex="-1"
			@switch="onPageSwitch"
			@pointerdown.capture="onInspectorPointerdown"
			@keydown="onManagerKeydown"
		>
			<div
				v-for="frame in inspectorMountFrames"
				:key="frame.value"
				class="page-frame"
				:id="frame.id"
				:value="frame.value"
			>
				<template v-if="frame.value === 'uiContainer'">
					<div class="uiElement-shared-head" />
					<div class="uiElement-shared-tail" />
				</template>
			</div>
		</PageManager>
		<InspectorSectionHost />
	</div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue';
import { inspectorPanelNodes } from '@app/composables/page-shell-nodes';
import { Inspector } from '@app/inspector/inspector.ts';
import { handleDraggingScrollbarPointerdown } from '@app/utils/element-utils';
import { blurInspectorControl, focusInspectorControl } from '@app/composables/useInspectorInput';
import { inspectorMountFrames } from '@app/components/inspector/inspector-pages';
import PageManager from '@app/components/common/PageManager.vue';
import InspectorSectionHost from '@app/components/layout/InspectorSectionHost.vue';
import {
	activeInspectorType,
	setActiveInspectorType,
	visibleInspectorSections
} from '@app/plugins/inspector-bridge';

// 面板根与页面管理器交给 inspector 单例（读表）。
// 挂载帧的 id 由页管理器渲染，页面组件按 DOM id 取（`inspectorPageRoots.pick` 的兜底）；
// 这里不再挂 ref —— `inspectorEls` 的读者已归零，登记只会留下一份会过期的副本。
const { bind } = inspectorPanelNodes.scoped();
const onPageSwitch = (_last: unknown, value: unknown) => {
	setActiveInspectorType(typeof value === 'string' ? value : null);
};

let panelResizeObserver: ResizeObserver | null = null;

onMounted(() => {
	const el = inspectorPanelNodes.pickHandle('panel')?.element();
	if (!el || typeof ResizeObserver === 'undefined') return;
	panelResizeObserver = new ResizeObserver(() => Inspector.inspectorResize?.());
	panelResizeObserver.observe(el);
});

onUnmounted(() => {
	panelResizeObserver?.disconnect();
	panelResizeObserver = null;
});

const onInspectorPointerdown = (event: PointerEvent) => {
	handleDraggingScrollbarPointerdown(
		event.currentTarget as HTMLElement,
		event as never,
		Inspector.scrollPointerdown as never
	);
};

const onManagerKeydown = (event: KeyboardEvent) => {
	Inspector.managerKeydown?.call(event.currentTarget as HTMLElement, event);
};

const onInputFocusIn = (event: FocusEvent) => {
	focusInspectorControl(event.target, event);
};

const onInputFocusOut = (event: FocusEvent) => {
	blurInspectorControl(event.target, event);
};

const hasPluginSections = computed(
	() => visibleInspectorSections(activeInspectorType.value).length > 0
);
</script>
