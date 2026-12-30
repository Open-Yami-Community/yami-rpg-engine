import { defineStore } from 'pinia';
import { ref } from 'vue';
import { pinia } from './pinia';

export interface TooltipPayload {
	content: string;
	clientX: number;
	clientY: number;
}

export const useTooltipStore = defineStore('tooltip', () => {
	const open = ref(false);
	const content = ref('');
	const clientX = ref(0);
	const clientY = ref(0);

	function show(payload: TooltipPayload): void {
		content.value = payload.content;
		clientX.value = payload.clientX;
		clientY.value = payload.clientY;
		open.value = true;
	}

	function close(): void {
		open.value = false;
	}

	return { open, content, clientX, clientY, show, close };
});

export function getTooltipStore(): ReturnType<typeof useTooltipStore> {
	return useTooltipStore(pinia);
}
