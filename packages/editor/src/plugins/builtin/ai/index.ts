import { definePlugin, type PluginManifest } from '@open-yami/plugin-sdk';
import type { PluginSource } from '@open-yami/plugin-host';
import { getYamiI18n, registerLocaleContribution } from '@app/i18n';
import { Editor } from '@app/services/project/editor.ts';
import { bootstrapResourceIndex, resetResourceIndex } from './services/resource-index/index.ts';
import { getAssistantUiStore } from './stores/assistant-ui';
import { aiLocaleData } from './locales/index.ts';
import { AI_PLUGIN_ID } from './constants.ts';
import { AI_SETTINGS_GROUP, AI_SETTINGS_SECTION_ID, aiSettingsOptions } from './settings.ts';

export { AI_PLUGIN_ID } from './constants.ts';
export const AI_OVERLAY_ID = 'open-yami.builtin.ai.overlay';
export const AI_TOGGLE_COMMAND = 'open-yami.builtin.ai.toggle';

function translate(key: string, fallback: string): string {
	try {
		const value = getYamiI18n().global.t(key);
		return value && value !== key ? value : fallback;
	} catch {
		return fallback;
	}
}

function createManifest(): PluginManifest {
	const title = translate('components.ai-assistant-window.title', 'AI Assistant');
	return {
		manifestVersion: 3,
		id: AI_PLUGIN_ID,
		kind: 'editor',
		displayName: title,
		description: '内置 AI 助手扩展：提供助手面板、事件助手与项目上下文能力。',
		author: 'Open Yami',
		version: '1.0.0',
		engines: {
			editor: '^1.0.0',
			core: '^1.0.0',
			pluginApi: '^2.0.0'
		},
		permissions: ['project:read', 'project:write', 'project:files', 'user:files', 'network'],
		activationEvents: ['onStartup'],
		contributes: {
			commands: [
				{
					id: AI_TOGGLE_COMMAND,
					title: translate('menuWindow.assistant', 'AI Assistant'),
					category: 'AI',
					description: '切换内置 AI 助手面板',
					keybindings: ['Mod+Shift+A']
				}
			],
			menus: [
				{
					id: 'open-yami.builtin.ai.window-menu',
					slot: 'window',
					title: translate('menuWindow.assistant', 'AI Assistant'),
					command: AI_TOGGLE_COMMAND
				}
			],
			overlays: [
				{
					id: AI_OVERLAY_ID,
					order: 100
				}
			]
		}
	};
}

const aiPlugin = definePlugin({
	activate(ctx) {
		const ui = getAssistantUiStore();
		const removeLocale = registerLocaleContribution(AI_PLUGIN_ID, aiLocaleData);
		ctx.signal.addEventListener('abort', removeLocale, { once: true });
		ctx.register('overlays', {
			id: AI_OVERLAY_ID,
			order: 100,
			component: () => import('./components/AssistantOverlay.vue')
		});
		ctx.commands.register({
			id: AI_TOGGLE_COMMAND,
			run: () => {
				if (Editor.state !== 'open') return null;
				ui.togglePanel();
				return ui.open;
			}
		});
		ctx.register('settings.sections', {
			id: AI_SETTINGS_SECTION_ID,
			group: AI_SETTINGS_GROUP,
			order: 10,
			options: aiSettingsOptions as unknown as Array<Record<string, unknown>>,
			component: () => import('./components/AiSettingsActions.vue')
		});
		ctx.on('project:opened', () => {
			if (Editor.state === 'open') bootstrapResourceIndex();
		});
		ctx.on('project:closed', () => {
			resetResourceIndex();
			ui.resetForProject(false);
		});
		if (Editor.state === 'open') bootstrapResourceIndex();
	},
	deactivate() {
		resetResourceIndex();
		getAssistantUiStore().closePanel();
	}
});

export function createAiPluginSource(): PluginSource {
	return {
		manifest: createManifest(),
		builtin: true,
		enabled: true,
		source: `builtin:${AI_PLUGIN_ID}`,
		load: () => ({ default: aiPlugin })
	};
}
