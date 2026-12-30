<template>
	<div class="page-frame" id="project" :ref="bind('page')" value="project" @resize="onPageResize">
		<div class="file-browser" id="project-browser" :ref="bind('browser')"></div>
	</div>
</template>

<script setup lang="ts">
import { onUnmounted } from 'vue';
import { projectNodes as projectNodeTable } from '@app/composables/engine-nodes';
import { getBrowserStore } from '@app/stores/browser';
const { bind, dispose } = projectNodeTable.scoped();
onUnmounted(dispose);

const onPageResize = (event: Event) => {
	getBrowserStore().pageResize(event);
};
</script>
