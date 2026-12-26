<template>
	<template v-for="record in overlays" :key="record.id">
		<PluginComponentHost :component="record.component" />
	</template>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import type { Disposable } from '@open-yami/plugin-sdk';
import type { PluginHost } from '@open-yami/plugin-host';
import PluginComponentHost from './PluginComponentHost.vue';
import { ensureEditorPluginHost } from '@app/plugins/editor-plugin-host';

interface OverlayRecord {
	id: string;
	component?: unknown;
}

const host = shallowRef<PluginHost | null>(null);
const overlays = ref<OverlayRecord[]>([]);
let registrySubscription: Disposable | null = null;
let disposed = false;

function refresh(): void {
	const current = host.value;
	if (!current) {
		overlays.value = [];
		return;
	}
	overlays.value = current.registry.list('overlays').map((record) => ({
		id: record.id,
		component: record.contribution.component
	}));
}

onMounted(() => {
	void ensureEditorPluginHost()
		.then((current) => {
			if (disposed) return;
			host.value = current;
			registrySubscription = current.registry.subscribe(refresh);
			refresh();
		})
		.catch((error: unknown) => {
			console.warn('[yami] plugin overlay host failed:', error);
		});
});

onBeforeUnmount(() => {
	disposed = true;
	registrySubscription?.dispose();
});
</script>
