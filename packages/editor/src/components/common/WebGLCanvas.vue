<template>
	<canvas
		ref="canvas"
		class="webgl-canvas"
		width="0"
		height="0"
		@webglcontextlost="onLost"
		@webglcontextrestored="onRestored"
	/>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';

const props = defineProps<{
	onCanvas?: (canvas: HTMLCanvasElement) => void;
	onLost?: (event: Event) => void;
	onRestored?: (event: Event) => void;
}>();

const canvas = ref<HTMLCanvasElement | null>(null);

onMounted(() => {
	if (canvas.value) props.onCanvas?.(canvas.value);
});

const onLost = (event: Event) => {
	props.onLost?.(event);
};

const onRestored = (event: Event) => {
	props.onRestored?.(event);
};
</script>

<style scoped lang="scss">
.webgl-canvas {
	position: absolute;
	width: 100%;
	height: 100%;
}
</style>
