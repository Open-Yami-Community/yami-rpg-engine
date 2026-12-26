<template>
	<WindowFrame id="setting" @confirm="onConfirm" @open="onOpen" @closed="onClosed">
		<template #title
			><TitleBar id="setting-title"
				>{{ t('components.setting.title') }}
				<div class="maximize" />
				<div class="close" /> </TitleBar
		></template>

		<div id="setting-layout">
			<YMSettingsNav id="setting-nav" v-model="activeSection" :groups="navGroups" />
			<YMSettingsContent id="setting-content">
				<section
					v-for="view in sectionViews"
					v-show="activeSection === view.rootId"
					:key="view.key"
					:id="view.paneId"
				>
					<div class="text setting-title" :id="view.titleId">{{ view.title }}</div>
					<div class="grid-box">
						<template v-for="field in view.fields" :key="field.id">
							<div class="text" :id="field.option.labelId">{{ field.label }}</div>
							<TextBox
								v-if="field.option.type === 'text'"
								:id="field.id"
								:label="field.label"
								:model-value="textValue(field)"
								:class="{ invalid: isInvalid(field) }"
								v-tip="field.tip"
								@update:model-value="(value) => updateField(field, value)"
							/>
							<NumberBox
								v-else-if="field.option.type === 'number'"
								:id="field.id"
								:label="field.label"
								:model-value="numberValue(field)"
								:min="field.option.min ?? 0"
								:max="field.option.max ?? 0"
								:step="field.option.step ?? 1"
								:decimals="field.option.decimals ?? 0"
								:class="{ invalid: isInvalid(field) }"
								v-tip="field.tip"
								@update:model-value="(value) => updateField(field, value)"
							/>
							<CheckBox
								v-else-if="field.option.type === 'checkbox'"
								:id="field.id"
								class="standard"
								:model-value="booleanValue(field)"
								:class="{ invalid: isInvalid(field) }"
								v-tip="field.tip"
								@update:model-value="(value) => updateField(field, value)"
							/>
							<SelectBox
								v-else-if="field.option.type === 'select'"
								:id="field.id"
								:label="field.label"
								:model-value="selectValue(field)"
								:items="selectItems[field.id] ?? []"
								:class="{ invalid: isInvalid(field) }"
								v-tip="field.tip"
								@update:model-value="(value) => updateField(field, value)"
							/>
						</template>
						<PluginComponentHost
							v-if="view.customComponent"
							:component="view.customComponent"
						/>
					</div>
				</section>
			</YMSettingsContent>
		</div>
	</WindowFrame>
</template>

<script setup lang="ts">
import { Window } from '@app/tools/window-object.ts';
import { computed, onMounted, onUnmounted, reactive, ref, shallowRef, watch } from 'vue';
import {
	provideSettingWindowBridge,
	resetSettingWindowBridge
} from '@app/composables/setting-window-bridge';
import { useI18n } from 'vue-i18n';
import { YMSettingsContent, YMSettingsNav, type SettingsNavGroup } from '@open-yami/ui-kit';
import WindowFrame from '@app/components/common/WindowFrame.vue';
import TitleBar from '@app/components/common/TitleBar.vue';
import CheckBox from '@app/components/common/CheckBox.vue';
import NumberBox from '@app/components/common/NumberBox.vue';
import TextBox from '@app/components/common/TextBox.vue';
import SelectBox from '@app/components/common/SelectBox.vue';
import PluginComponentHost from '@app/components/plugins/PluginComponentHost.vue';
import { ensureEditorPluginHost } from '@app/plugins/editor-plugin-host';
import type { Disposable, SettingsSectionContribution } from '@open-yami/plugin-sdk';
import type { PluginHost } from '@open-yami/plugin-host';
import { SettingConfig } from '@app/services/project/setting-config';
import { settingSchema } from '@app/services/project/setting-config/schema.ts';
import type {
	SelectItem,
	SettingConfigShape,
	SettingOption,
	SettingSection
} from '@app/services/project/setting-config/types.ts';
import { ApkBuilder } from '@app/module/apkbuilder.ts';

const onConfirm = () => {
	Window.close?.('setting');
};

const { t, te, locale } = useI18n();

const activeSection = ref('server');

interface NavItemWithOrder {
	id: string;
	label: string;
	order: number;
}

interface NavGroupWithOrder {
	id: string;
	label: string;
	items: NavItemWithOrder[];
}

const baseNavGroups = computed<NavGroupWithOrder[]>(() => [
	{
		id: 'general',
		label: t('components.setting-group-general.content'),
		items: [
			{ id: 'server', label: t('components.setting-title-server.content'), order: 0 },
			{ id: 'other', label: t('components.setting-title-other.content'), order: 20 },
			{ id: 'startup', label: t('components.setting-title-startup.content'), order: 30 },
			{ id: 'update', label: t('components.setting-title-update.content'), order: 40 }
		]
	},
	{
		id: 'build',
		label: t('components.setting-group-build.content'),
		items: [
			{
				id: 'apkbuild',
				label: t('components.setting-title-apkbuild.content'),
				order: 0
			},
			{ id: 'signed', label: t('components.setting-title-signed.content'), order: 10 }
		]
	},
	{
		id: 'resource',
		label: t('components.setting-group-resource.content'),
		items: [
			{ id: 'recent', label: t('components.setting-title-recent.content'), order: 0 },
			{ id: 'github', label: t('components.setting-title-github.content'), order: 10 }
		]
	}
]);

interface SettingFieldView {
	id: string;
	sectionPath: string[];
	option: SettingOption;
	label: string;
	tip: string;
}

interface SettingSectionView {
	key: string;
	rootId: string;
	paneId: string;
	titleId: string;
	title: string;
	fields: SettingFieldView[];
	customComponent?: unknown;
}

interface SettingSectionWithCustom extends SettingSection {
	customComponent?: unknown;
}

const config = shallowRef<SettingConfigShape>(reactive(SettingConfig.config));
const selectItems = reactive<Record<string, SelectItem[]>>({});
const errors = reactive<Record<string, string | null>>({});
const pluginSections = ref<SettingsSectionContribution[]>([]);
const host = shallowRef<PluginHost | null>(null);
let registrySubscription: Disposable | null = null;
let disposed = false;

function refreshPluginSections(): void {
	const current = host.value;
	pluginSections.value = current
		? current.registry
				.list('settings.sections')
				.map((record) => record.contribution as SettingsSectionContribution)
		: [];
}

const sectionTitle = (contribution: SettingsSectionContribution): string => {
	if (contribution.title) return contribution.title;
	const key = `components.setting-title-${contribution.id}.content`;
	return te(key) ? t(key) : contribution.id;
};

const navGroups = computed<SettingsNavGroup[]>(() => {
	const groups = baseNavGroups.value.map((group) => ({
		id: group.id,
		label: group.label,
		items: [...group.items]
	}));
	for (const contribution of pluginSections.value) {
		const groupId = contribution.group ?? 'general';
		let group = groups.find((entry) => entry.id === groupId);
		if (!group) {
			group = { id: groupId, label: groupId, items: [] };
			groups.push(group);
		}
		group.items.push({
			id: contribution.id,
			label: sectionTitle(contribution),
			order: contribution.order ?? 100
		});
	}
	return groups.map((group) => ({
		id: group.id,
		label: group.label,
		items: [...group.items]
			.sort((left, right) => left.order - right.order || left.id.localeCompare(right.id))
			.map(({ id, label }) => ({ id, label }))
	}));
});

const combinedSections = computed<SettingSectionWithCustom[]>(() => {
	const extra: SettingSectionWithCustom[] = [];
	for (const contribution of pluginSections.value) {
		const options = Array.isArray(contribution.options) ? contribution.options : [];
		if (options.length === 0 && contribution.component === undefined) continue;
		extra.push({
			id: contribution.id,
			titleFallback: contribution.title,
			options: options as unknown as SettingOption[],
			customComponent: contribution.component
		});
	}
	return [...settingSchema, ...extra];
});

const optionIdOf = (sectionPath: string[], option: SettingOption): string =>
	option.id ?? `setting-${[...sectionPath, option.key].join('-')}`;

const readConfigValue = (sectionPath: string[], key: string): unknown => {
	let value: unknown = config.value;
	for (const part of sectionPath) {
		value = (value as Record<string, unknown> | undefined)?.[part];
	}
	return (value as Record<string, unknown> | undefined)?.[key];
};

const writeConfigValue = (sectionPath: string[], key: string, value: unknown): void => {
	let target = config.value as unknown as Record<string, unknown>;
	for (const part of sectionPath) {
		if (target[part] == null || typeof target[part] !== 'object') target[part] = {};
		target = target[part] as Record<string, unknown>;
	}
	target[key] = value;
};

const resolvePathTip = (value: unknown): string => {
	const line = typeof value === 'string' ? value : String(value ?? '');
	try {
		return ApkBuilder.processPathOnly(line);
	} catch {
		return line;
	}
};

const labelOf = (sectionPath: string[], option: SettingOption): string => {
	if (option.labelKey) return t(`confirmation.${option.labelKey}`) || option.labelFallback || '';
	const key = `components.${optionIdOf(sectionPath, option)}.label`;
	return te(key) ? t(key) : (option.labelFallback ?? '');
};

const titleOf = (titleId: string, section: SettingSection): string => {
	if (section.titleKey)
		return t(`confirmation.${section.titleKey}`) || section.titleFallback || '';
	const key = `components.${titleId}.content`;
	return te(key) ? t(key) : (section.titleFallback ?? '');
};

const tipOf = (sectionPath: string[], option: SettingOption): string => {
	if (option.tooltipPath) return resolvePathTip(readConfigValue(sectionPath, option.key));
	const key = `components.${optionIdOf(sectionPath, option)}.tip`;
	return te(key) ? t(key) : '';
};

const sectionViews = computed<SettingSectionView[]>(() => {
	const views: SettingSectionView[] = [];
	const walk = (
		sections: SettingSectionWithCustom[],
		basePath: string[],
		rootId: string
	): void => {
		for (const section of sections) {
			const path = [...basePath, section.id];
			const root = rootId || section.id;
			const titleId = `setting-title-${path.join('-')}`;
			const fields: SettingFieldView[] = [];
			for (const option of section.options) {
				if (option.hidden) continue;
				fields.push({
					id: optionIdOf(path, option),
					sectionPath: path,
					option,
					label: labelOf(path, option),
					tip: tipOf(path, option)
				});
			}
			views.push({
				key: path.join('-'),
				rootId: root,
				paneId: `setting-pane-${path.join('-')}`,
				titleId,
				title: titleOf(titleId, section),
				fields,
				customComponent: section.customComponent
			});
			if (section.subgroups) walk(section.subgroups, path, root);
		}
	};
	walk(combinedSections.value, [], '');
	return views;
});

const fieldValue = (field: SettingFieldView): unknown => {
	const value = readConfigValue(field.sectionPath, field.option.key);
	return value === undefined ? field.option.default : value;
};

const textValue = (field: SettingFieldView): string => {
	const value = fieldValue(field);
	return value == null ? '' : String(value);
};

const numberValue = (field: SettingFieldView): number => {
	const value = Number(fieldValue(field));
	return Number.isFinite(value) ? value : 0;
};

const booleanValue = (field: SettingFieldView): boolean => Boolean(fieldValue(field));

const selectValue = (field: SettingFieldView): unknown => fieldValue(field);

const isInvalid = (field: SettingFieldView): boolean => Boolean(errors[field.id]);

const updateField = (field: SettingFieldView, value: unknown): void => {
	writeConfigValue(field.sectionPath, field.option.key, value);
	const target = config.value as unknown as Record<string, unknown>;
	const settingValue = value as string | number | boolean;
	errors[field.id] = field.option.validate ? field.option.validate(settingValue, target) : null;
	field.option.onChange?.(settingValue, target);
};

let selectLoadSeq = 0;
let opened = false;

const collectSelectDefs = (): Array<{ id: string; option: SettingOption }> => {
	const defs: Array<{ id: string; option: SettingOption }> = [];
	const walk = (sections: SettingSection[], basePath: string[]): void => {
		for (const section of sections) {
			const path = [...basePath, section.id];
			for (const option of section.options) {
				if (!option.hidden && option.type === 'select' && option.optionsFn) {
					defs.push({ id: optionIdOf(path, option), option });
				}
			}
			if (section.subgroups) walk(section.subgroups, path);
		}
	};
	walk(combinedSections.value, []);
	return defs;
};

const reloadSelectItems = async (): Promise<void> => {
	const seq = ++selectLoadSeq;
	await Promise.all(
		collectSelectDefs().map(async ({ id, option }) => {
			try {
				const items = await option.optionsFn!({
					get: (key: string) => t(`confirmation.${key}`),
					config: config.value as unknown as Record<string, unknown>
				});
				if (seq !== selectLoadSeq) return;
				selectItems[id] = items;
			} catch (error) {
				console.warn('[setting] select options failed:', id, error);
			}
		})
	);
};

const onOpen = (): void => {
	SettingConfig.load();
	config.value = reactive(SettingConfig.config);
	const pending = SettingConfig.takePendingSection();
	if (pending) activeSection.value = pending;
	for (const key of Object.keys(errors)) delete errors[key];
	opened = true;
	void reloadSelectItems();
};

const onClosed = (): void => {
	SettingConfig.save();
};

watch(locale, () => {
	if (opened) void reloadSelectItems();
});

watch(pluginSections, () => {
	if (opened) void reloadSelectItems();
});

onMounted(() => {
	const api = {
		openSection: (id: string) => {
			activeSection.value = id;
		}
	};
	provideSettingWindowBridge(api);
	void ensureEditorPluginHost()
		.then((current) => {
			if (disposed) return;
			host.value = current;
			registrySubscription = current.registry.subscribe(refreshPluginSections);
			refreshPluginSections();
		})
		.catch((error: unknown) => {
			console.warn('[setting] plugin settings bridge failed:', error);
		});
	onUnmounted(() => {
		disposed = true;
		registrySubscription?.dispose();
		resetSettingWindowBridge(api);
	});
});
</script>

<style lang="scss">
@use 'abstracts' as ym;

#setting {
	@include ym.dialog-window(760px, 640px);
}

#setting-layout {
	display: flex;
	width: 100%;
	height: 100%;
	min-height: 0;
	box-sizing: border-box;
}

#setting-content {
	box-sizing: border-box;
}

#setting-content section {
	display: block;
	max-width: 620px;
	margin: 0 auto;
}

#setting-content .setting-title {
	display: block;
	margin: 0 0 14px;
	padding: 0;
	font-size: 20px;
	font-weight: 600;
	grid-column: auto;
	white-space: normal;
}

#setting-content .grid-box {
	margin: 0 0 18px;
	grid-template-columns: 150px minmax(0, 1fr);
	grid-gap: 8px 16px;
}

#setting-content .grid-box > .text {
	line-height: 28px;
	border: 0;
	outline: 0;
	background: transparent;
	box-shadow: none;
	text-decoration: none;
}
</style>
