import { getYamiI18n } from '@app/i18n';
import type { SettingOption } from '@app/services/project/setting-config/types.ts';

export const AI_SETTINGS_SECTION_ID = 'ai';
export const AI_SETTINGS_GROUP = 'general';

const t = (key: string): string => getYamiI18n().global.t(key);

export const aiSettingsOptions: SettingOption[] = [
	{
		key: 'provider',
		type: 'select',
		default: 'openai',
		optionsFn: () => [
			{
				name: t('components.setting-ai-provider-openai.name'),
				value: 'openai'
			},
			{
				name: t('components.setting-ai-provider-custom.name'),
				value: 'custom'
			}
		]
	},
	{ key: 'baseUrl', type: 'text', default: 'https://api.openai.com/v1' },
	{ key: 'model', type: 'text', default: 'gpt-4o-mini' },
	{ key: 'apiKey', type: 'text', default: '' },
	{
		key: 'maxTokens',
		type: 'number',
		default: 1500,
		min: 1,
		max: 100000,
		validate: (v) => {
			const n = Number(v);
			return Number.isInteger(n) && n >= 1 && n <= 100000 ? null : '1-100000';
		}
	},
	{
		key: 'temperature',
		type: 'number',
		default: 0.3,
		min: 0,
		max: 2,
		step: 0.1,
		decimals: 2,
		validate: (v) => {
			const n = Number(v);
			return Number.isFinite(n) && n >= 0 && n <= 2 ? null : '0-2';
		}
	},
	{
		key: 'reasoningEffort',
		type: 'select',
		default: 'off',
		optionsFn: () => [
			{
				name: t('components.setting-ai-reasoning-effort-off.name'),
				value: 'off'
			},
			{
				name: t('components.setting-ai-reasoning-effort-low.name'),
				value: 'low'
			},
			{
				name: t('components.setting-ai-reasoning-effort-medium.name'),
				value: 'medium'
			},
			{
				name: t('components.setting-ai-reasoning-effort-high.name'),
				value: 'high'
			}
		]
	},
	{
		key: 'timeoutMs',
		type: 'number',
		default: 180000,
		min: 1000,
		max: 600000,
		step: 1000,
		validate: (v) => {
			const n = Number(v);
			return Number.isInteger(n) && n >= 1000 && n <= 600000 ? null : '1000-600000';
		}
	},
	{ key: 'stream', type: 'checkbox', default: true },
	{ key: 'allowEventContext', type: 'checkbox', default: true },
	{ key: 'systemPromptExtra', type: 'text', default: '' },
	{ key: 'autoApply', type: 'checkbox', default: false },
	{ key: 'autoResourceIndex', type: 'checkbox', default: true },
	{ key: 'keepFloatingBall', type: 'checkbox', default: true }
];
