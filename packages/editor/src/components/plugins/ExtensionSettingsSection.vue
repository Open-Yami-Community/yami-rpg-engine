<template>
	<div class="extension-settings-section">
		<div v-for="field in fields" :key="field.id" class="extensions-field">
			<span class="extensions-field-label">{{ field.label }}</span>
			<div
				class="extensions-field-control"
				:class="{ 'extensions-field-control-inline': field.option.type === 'checkbox' }"
			>
				<TextBox
					v-if="field.option.type === 'text'"
					:id="field.id"
					:model-value="textValue(field.option)"
					:class="{ invalid: isInvalid(field.option) }"
					@update:model-value="(value) => updateField(field.option, value)"
				/>
				<NumberBox
					v-else-if="field.option.type === 'number'"
					:id="field.id"
					:model-value="numberValue(field.option)"
					:min="field.option.min ?? 0"
					:max="field.option.max ?? 0"
					:step="field.option.step ?? 1"
					:decimals="field.option.decimals ?? 0"
					:class="{ invalid: isInvalid(field.option) }"
					@update:model-value="(value) => updateField(field.option, value)"
				/>
				<CheckBox
					v-else-if="field.option.type === 'checkbox'"
					:id="field.id"
					standard
					:model-value="booleanValue(field.option)"
					:class="{ invalid: isInvalid(field.option) }"
					@update:model-value="(value) => updateField(field.option, value)"
				/>
				<SelectBox
					v-else-if="field.option.type === 'select'"
					:id="field.id"
					:model-value="selectValue(field.option)"
					:items="selectItems[field.id] ?? []"
					:class="{ invalid: isInvalid(field.option) }"
					@update:model-value="(value) => updateField(field.option, value)"
				/>
			</div>
			<span v-if="field.tip" class="extensions-field-desc">{{ field.tip }}</span>
		</div>
		<PluginComponentHost
			v-if="contribution.component !== undefined"
			:component="contribution.component"
		/>
	</div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SettingsSectionContribution } from '@open-yami/plugin-sdk';
import CheckBox from '@app/components/common/CheckBox.vue';
import NumberBox from '@app/components/common/NumberBox.vue';
import SelectBox from '@app/components/common/SelectBox.vue';
import TextBox from '@app/components/common/TextBox.vue';
import PluginComponentHost from '@app/components/plugins/PluginComponentHost.vue';
import { SettingConfig } from '@app/services/project/setting-config';
import type { SelectItem, SettingOption } from '@app/services/project/setting-config/types.ts';

const props = defineProps<{ contribution: SettingsSectionContribution }>();
const { t, te, locale } = useI18n();

const values = reactive<Record<string, unknown>>({});
const selectItems = reactive<Record<string, SelectItem[]>>({});
const errors = reactive<Record<string, string | null>>({});

const options = computed<SettingOption[]>(() =>
	Array.isArray(props.contribution.options)
		? (props.contribution.options as unknown as SettingOption[])
		: []
);

const optionId = (option: SettingOption): string =>
	option.id ?? `setting-${props.contribution.id}-${option.key}`;

const fields = computed(() =>
	options.value
		.filter((option) => !option.hidden)
		.map((option) => ({
			id: optionId(option),
			option,
			label: labelOf(option),
			tip: tipOf(option)
		}))
);

function labelOf(option: SettingOption): string {
	if (option.labelKey) {
		return t(`confirmation.${option.labelKey}`) || option.labelFallback || '';
	}
	const key = `components.${optionId(option)}.label`;
	return te(key) ? t(key) : (option.labelFallback ?? '');
}

function tipOf(option: SettingOption): string {
	const key = `components.${optionId(option)}.tip`;
	return te(key) ? t(key) : '';
}

function storedSection(): Record<string, unknown> {
	const root = SettingConfig.config as unknown as Record<string, unknown>;
	const current = root[props.contribution.id];
	if (!current || typeof current !== 'object') {
		const created: Record<string, unknown> = {};
		root[props.contribution.id] = created;
		return created;
	}
	return current as Record<string, unknown>;
}

function loadValues(): void {
	const section = storedSection();
	for (const option of options.value) {
		values[option.key] =
			section[option.key] === undefined ? option.default : section[option.key];
	}
}

function fieldValue(option: SettingOption): unknown {
	const value = values[option.key];
	return value === undefined ? option.default : value;
}

function textValue(option: SettingOption): string {
	const value = fieldValue(option);
	return value == null ? '' : String(value);
}

function numberValue(option: SettingOption): number {
	const value = Number(fieldValue(option));
	return Number.isFinite(value) ? value : 0;
}

function booleanValue(option: SettingOption): boolean {
	return Boolean(fieldValue(option));
}

function selectValue(option: SettingOption): unknown {
	return fieldValue(option);
}

function isInvalid(option: SettingOption): boolean {
	return Boolean(errors[option.key]);
}

function updateField(option: SettingOption, value: unknown): void {
	const section = storedSection();
	values[option.key] = value;
	section[option.key] = value;
	const settingValue = value as string | number | boolean;
	errors[option.key] = option.validate
		? option.validate(settingValue, SettingConfig.config as unknown as Record<string, unknown>)
		: null;
	option.onChange?.(settingValue, SettingConfig.config as unknown as Record<string, unknown>);
	SettingConfig.save();
}

async function reloadSelectItems(): Promise<void> {
	await Promise.all(
		options.value
			.filter((option) => !option.hidden && option.type === 'select' && option.optionsFn)
			.map(async (option) => {
				try {
					selectItems[optionId(option)] = await option.optionsFn!({
						get: (key: string) => t(`confirmation.${key}`),
						config: SettingConfig.config as unknown as Record<string, unknown>
					});
				} catch (error) {
					console.warn('[extensions] setting options failed:', option.key, error);
				}
			})
	);
}

watch(
	() => props.contribution.id,
	() => {
		for (const key of Object.keys(errors)) delete errors[key];
		loadValues();
		void reloadSelectItems();
	}
);

watch(locale, () => {
	void reloadSelectItems();
});

onMounted(() => {
	loadValues();
	void reloadSelectItems();
});
</script>
