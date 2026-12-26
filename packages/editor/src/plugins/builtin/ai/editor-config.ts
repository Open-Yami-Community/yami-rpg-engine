import { getEditorStore } from '@app/stores/editor';

export interface AssistantBallPosition {
	side: 'left' | 'right';
	top: number;
}

export interface AssistantPanelPosition {
	left: number;
	top: number;
}

export interface AssistantEditorConfig {
	ball?: AssistantBallPosition;
	panel?: AssistantPanelPosition;
}

export function readAssistantConfig(): AssistantEditorConfig | undefined {
	const config = getEditorStore().config as Record<string, unknown> | null;
	const assistant = config?.assistant;
	return assistant && typeof assistant === 'object'
		? (assistant as AssistantEditorConfig)
		: undefined;
}

export function writeAssistantConfig(patch: Partial<AssistantEditorConfig>): void {
	const config = getEditorStore().config as Record<string, unknown> | null;
	if (!config) return;
	config.assistant = { ...readAssistantConfig(), ...patch };
}
