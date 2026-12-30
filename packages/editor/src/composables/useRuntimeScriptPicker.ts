import { reactive } from 'vue';
import { getYamiI18n } from '@app/i18n';
import { activeRuntimeScripts, runtimeExtensionSnapshot } from '@app/plugins/runtime-bridge';
import { getWindowStore } from '@app/stores/window';

export interface RuntimeScriptPickerItem {
	id: string;
	title: string;
	description: string;
	role: string;
	roleLabel: string;
	extensionMeta: string;
}

interface RuntimeScriptPickerOptions {
	onSelect?: (scriptId: string) => void;
	onChooseProjectFile?: () => void;
}

const state = reactive<{ items: RuntimeScriptPickerItem[] }>({ items: [] });
let callbacks: RuntimeScriptPickerOptions = {};

function translate(key: string, named?: Record<string, unknown>): string {
	return getYamiI18n().global.t(key, named ?? {});
}

function roleLabel(role: string): string {
	if (!role) return '';
	const key = `components.extensions.runtime-script-role-${role}`;
	const text = translate(key);
	return text === key ? role : text;
}

function buildItems(): RuntimeScriptPickerItem[] {
	return activeRuntimeScripts().map((runtimeScript) => {
		const pluginId = typeof runtimeScript.pluginId === 'string' ? runtimeScript.pluginId : '';
		const snapshot = runtimeExtensionSnapshot(pluginId);
		const extensionName = snapshot?.displayName || pluginId || runtimeScript.id;
		const extensionVersion = snapshot?.version ?? '';
		const extensionMeta = extensionVersion
			? translate('components.extensions.runtime-script-picker-extension-version', {
					name: extensionName,
					version: extensionVersion
				})
			: translate('components.extensions.runtime-script-picker-extension', {
					name: extensionName
				});
		return {
			id: runtimeScript.id,
			title: runtimeScript.title ?? runtimeScript.id,
			description: runtimeScript.description ?? '',
			role: runtimeScript.role ?? '',
			roleLabel: roleLabel(runtimeScript.role ?? ''),
			extensionMeta
		};
	});
}

export function openRuntimeScriptPicker(options: RuntimeScriptPickerOptions = {}): void {
	callbacks = options;
	state.items = buildItems();
	getWindowStore().openWith('runtime-script-picker');
}

export function selectRuntimeScript(scriptId: string): void {
	const callback = callbacks.onSelect;
	callbacks = {};
	getWindowStore().close('runtime-script-picker');
	callback?.(scriptId);
}

export function chooseRuntimeProjectScriptFile(): void {
	const callback = callbacks.onChooseProjectFile;
	callbacks = {};
	getWindowStore().close('runtime-script-picker');
	callback?.();
}

export function closeRuntimeScriptPicker(): void {
	callbacks = {};
}

export function useRuntimeScriptPicker() {
	return {
		state,
		selectRuntimeScript,
		chooseRuntimeProjectScriptFile,
		closeRuntimeScriptPicker
	};
}
