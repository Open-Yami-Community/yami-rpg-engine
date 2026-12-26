import { describe, expect, it } from 'vitest';
import { DEFAULT_AI_CONFIG } from '../services/config.ts';
import { aiSettingsOptions } from '../settings.ts';

const byKey = (key: string) => aiSettingsOptions.find((option) => option.key === key)!;

describe('AI 设置分区', () => {
	it('包含全部可配置项', () => {
		expect(aiSettingsOptions.map((option) => option.key)).toEqual([
			'provider',
			'baseUrl',
			'model',
			'apiKey',
			'maxTokens',
			'temperature',
			'reasoningEffort',
			'timeoutMs',
			'stream',
			'allowEventContext',
			'systemPromptExtra',
			'autoApply',
			'autoResourceIndex',
			'keepFloatingBall'
		]);
	});

	it('默认值与默认 AI 配置一致', () => {
		const defaults = DEFAULT_AI_CONFIG as unknown as Record<string, unknown>;
		for (const option of aiSettingsOptions) {
			expect(option.default).toBe(defaults[option.key]);
		}
	});

	it('数值项校验越界值', () => {
		expect(byKey('temperature').validate!(2.5, {})).not.toBeNull();
		expect(byKey('temperature').validate!(0.5, {})).toBeNull();
		expect(byKey('maxTokens').validate!(0, {})).not.toBeNull();
		expect(byKey('maxTokens').validate!(2000, {})).toBeNull();
		expect(byKey('timeoutMs').validate!(10, {})).not.toBeNull();
		expect(byKey('timeoutMs').validate!(60000, {})).toBeNull();
	});

	it('供应商选项提供 openai 与 custom', async () => {
		const provider = byKey('provider');
		const items = await provider.optionsFn!({ get: (key) => key, config: {} });
		expect(items.map((item) => item.value)).toEqual(['openai', 'custom']);
		expect(items.every((item) => typeof item.name === 'string')).toBe(true);
	});

	it('思考等级选项为 off/low/medium/high', async () => {
		const effort = byKey('reasoningEffort');
		const items = await effort.optionsFn!({ get: (key) => key, config: {} });
		expect(items.map((item) => item.value)).toEqual(['off', 'low', 'medium', 'high']);
	});
});
