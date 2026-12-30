<template>
	<YMTitleBar ref="ym" :id="props.id">
		<slot />
	</YMTitleBar>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { YMTitleBar } from '@open-yami/ui-kit';

interface Props {
	id?: string;
}

const props = withDefaults(defineProps<Props>(), { id: '' });

const ym = ref<{
	root: HTMLElement | null;
} | null>(null);

const root = computed<HTMLElement | null>(() => ym.value?.root ?? null);

defineExpose({ root });
</script>
