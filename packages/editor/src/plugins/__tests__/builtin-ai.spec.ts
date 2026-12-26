import { afterEach, describe, expect, it } from 'vitest';
import { PluginHost } from '@open-yami/plugin-host';
import { applyLocaleData, getYamiI18n, initYamiI18n } from '@app/i18n';
import { getEditorStore } from '@app/stores/editor';
import { getAssistantUiStore } from '@app/plugins/builtin/ai/stores/assistant-ui';
import {
	AI_OVERLAY_ID,
	AI_PLUGIN_ID,
	AI_TOGGLE_COMMAND,
	createAiPluginSource
} from '@app/plugins/builtin/ai';

async function createHost(): Promise<PluginHost> {
	const host = new PluginHost({ editorVersion: '1.0.0', coreVersion: '1.0.0' });
	await host.addSource(createAiPluginSource());
	return host;
}

afterEach(() => {
	getAssistantUiStore().closePanel();
	getEditorStore().setState('closed');
});

describe('builtin AI extension', () => {
	it('registers as an enabled builtin plugin with overlay, menu and command contributions', async () => {
		const host = await createHost();
		const snapshot = host.get(AI_PLUGIN_ID);
		expect(snapshot?.builtin).toBe(true);
		expect(snapshot?.enabled).toBe(true);
		expect(snapshot?.contributes.overlays).toBe(1);
		expect(snapshot?.contributes.commands).toBe(1);
		expect(snapshot?.contributes.menus).toBe(1);
		expect(host.registry.get('overlays', AI_OVERLAY_ID)).toBeTruthy();
		expect(host.registry.get('commands', AI_TOGGLE_COMMAND)).toBeTruthy();
	});

	it('activates on startup and registers the overlay component', async () => {
		const host = await createHost();
		await host.fireActivationEvent('onStartup');
		expect(host.get(AI_PLUGIN_ID)?.state).toBe('active');
		const overlay = host.registry.get('overlays', AI_OVERLAY_ID);
		expect(typeof overlay?.contribution.component).toBe('function');
	});

	it('toggles the assistant panel through the contributed command when a project is open', async () => {
		const host = await createHost();
		await host.fireActivationEvent('onStartup');
		getEditorStore().setState('open');
		await host.executeCommand(AI_TOGGLE_COMMAND);
		expect(getAssistantUiStore().open).toBe(true);
		await host.executeCommand(AI_TOGGLE_COMMAND);
		expect(getAssistantUiStore().open).toBe(false);
	});

	it('does not open the assistant panel while no project is open', async () => {
		const host = await createHost();
		await host.fireActivationEvent('onStartup');
		getEditorStore().setState('closed');
		await host.executeCommand(AI_TOGGLE_COMMAND);
		expect(getAssistantUiStore().open).toBe(false);
	});

	it('removes its overlay and contributions when disabled', async () => {
		const host = await createHost();
		await host.fireActivationEvent('onStartup');
		expect(host.registry.get('overlays', AI_OVERLAY_ID)).toBeTruthy();
		await host.setEnabled(AI_PLUGIN_ID, false);
		expect(host.registry.get('overlays', AI_OVERLAY_ID)).toBeUndefined();
		expect(host.registry.get('commands', AI_TOGGLE_COMMAND)).toBeUndefined();
		expect(host.get(AI_PLUGIN_ID)?.enabled).toBe(false);
	});

	it('registers its translations while active', async () => {
		initYamiI18n();
		applyLocaleData('en-US', { properties: {}, components: {} });
		const host = await createHost();
		await host.fireActivationEvent('onStartup');
		expect(getYamiI18n().global.t('components.ai-assistant-window.title')).toBe('AI Assistant');
		await host.setEnabled(AI_PLUGIN_ID, false);
		expect(getYamiI18n().global.t('components.ai-assistant-window.title')).toBe(
			'components.ai-assistant-window.title'
		);
	});

	it('restores overlay and settings section after disabling, enabling and activating again', async () => {
		const host = await createHost();
		await host.fireActivationEvent('onStartup');
		expect(host.registry.get('settings.sections', 'ai')).toBeTruthy();
		await host.setEnabled(AI_PLUGIN_ID, false);
		expect(host.registry.get('settings.sections', 'ai')).toBeUndefined();
		await host.setEnabled(AI_PLUGIN_ID, true);
		expect(
			host.registry.get('overlays', AI_OVERLAY_ID)?.contribution.component
		).toBeUndefined();
		await host.activate(AI_PLUGIN_ID);
		expect(host.registry.get('overlays', AI_OVERLAY_ID)?.contribution.component).toBeTypeOf(
			'function'
		);
		expect(host.registry.get('settings.sections', 'ai')).toBeTruthy();
	});
});
