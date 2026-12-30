<template>
	<YMNavBar ref="ym" :id="props.id">
		<slot />
	</YMNavBar>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { YMNavBar } from '@open-yami/ui-kit';

interface Props {
	id?: string;
}

const props = withDefaults(defineProps<Props>(), { id: '' });

const ym = ref<{
	root: HTMLElement | null;
	read(): unknown;
	write(value: unknown): void;
	unselect(): void;
} | null>(null);
const root = computed<HTMLElement | null>(() => ym.value?.root ?? null);

const read = (): unknown => ym.value?.read();
const write = (value: unknown): void => ym.value?.write(value);
const unselect = (): void => ym.value?.unselect();

defineExpose({ read, write, unselect, root });
</script>
