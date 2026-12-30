import type {
	RuntimeCommandSchema,
	RuntimeParameterSchema,
	RuntimePluginSchema,
	RuntimeScriptSchema
} from '@open-yami/plugin-sdk';
import {
	activeRuntimeCommands,
	activeRuntimePlugins,
	activeRuntimeScripts
} from './runtime-bridge';
import {
	isParameterTypeCompatible,
	parameterDefaultValue,
	runtimeParameterValuesEqual
} from './runtime-plugin-adapter';

export type RuntimeMetaOverviewShape = {
	requires: { plugin: string; version: string }[];
	plugin?: string;
	author?: string;
	link?: string;
	version?: string;
	deprecated?: string | boolean;
	desc?: string;
	code?: string;
	groupId?: string;
	template?: string;
	pluginId?: string;
	kind?: 'plugin' | 'command' | 'script';
};

export type RuntimeMetaParameterShape = {
	key: string;
	type: string;
	value: unknown;
	group: string | null;
	options?: (string | number | boolean)[];
	dataItems?: { name: string; value: unknown }[];
	min?: number;
	max?: number;
	decimals?: number;
	filter?: string;
	alias?: string;
	desc?: string;
	placeholder?: string;
	readonly?: boolean;
	hidden?: boolean;
	prefix?: string;
	suffix?: string;
	itemType?: string;
	repeatableGroup?: { parameters: RuntimeMetaParameterShape[] };
	validate?: {
		pattern: RegExp | null;
		notEmpty: boolean | null;
		minLength?: number;
		maxLength?: number;
	};
	[k: string]: unknown;
};

export type RuntimeMetaShape = {
	overview: RuntimeMetaOverviewShape;
	parameters: RuntimeMetaParameterShape[];
	manager: {
		states: Record<string, boolean>;
		update: (parameters: Record<string, unknown>) => void;
	};
	langMap: {
		active: string;
		update(): { active: string; get(key: string | undefined): string };
	};
};

export type RuntimeMetaManifestEntry = {
	parameters: RuntimeMetaParameterShape[] | null;
	langMap: RuntimeMetaShape['langMap'];
	manager: RuntimeMetaShape['manager'];
	overview?: RuntimeMetaOverviewShape;
};

const identityLangMap = () => ({
	active: '',
	update() {
		return {
			active: '',
			get(key: string | undefined): string {
				return key ?? '';
			}
		};
	}
});

function normalizeType(type: string): string {
	if (type === 'image' || type === 'audio') return 'file';
	return type;
}

function safeRegExp(pattern: string): RegExp | null {
	try {
		return new RegExp(pattern);
	} catch {
		return null;
	}
}

export function runtimeParameterToMeta(
	parameter: RuntimeParameterSchema,
	fallbackValues?: Record<string, unknown>
): RuntimeMetaParameterShape {
	const type = normalizeType(parameter.type);
	const options = parameter.options;
	const values = options?.map((option) => option.value) ?? [];
	const dataItems = options?.map((option) => ({
		name: option.label ?? String(option.value),
		value: option.value
	}));
	const fallback = fallbackValues?.[parameter.key];
	const value =
		fallback !== undefined && isParameterTypeCompatible(parameter, fallback)
			? fallback
			: parameterDefaultValue(parameter);
	const hasValidate =
		parameter.required !== undefined ||
		parameter.minLength !== undefined ||
		parameter.maxLength !== undefined ||
		parameter.pattern !== undefined;
	const meta: RuntimeMetaParameterShape = {
		key: parameter.key,
		type,
		value,
		group: parameter.group ?? null,
		filter: typeof parameter.filter === 'string' ? parameter.filter : undefined,
		alias: parameter.title ?? parameter.alias ?? parameter.key,
		desc: parameter.description,
		placeholder: parameter.placeholder,
		readonly: parameter.readonly,
		hidden: parameter.hidden,
		min: parameter.minimum,
		max: parameter.maximum,
		decimals: parameter.decimals,
		prefix: parameter.prefix,
		suffix: parameter.suffix,
		wrap: parameter.wrap === true
	};
	if (hasValidate) {
		meta.validate = {
			notEmpty: parameter.required ?? null,
			minLength: parameter.minLength,
			maxLength: parameter.maxLength,
			pattern: parameter.pattern ? safeRegExp(parameter.pattern) : null
		};
	}
	if (type === 'option') {
		meta.options = values;
		meta.dataItems = dataItems;
	}
	if (parameter.itemType !== undefined) {
		meta.itemType = parameter.itemType;
	}
	if (parameter.repeatableGroup && Array.isArray(parameter.repeatableGroup.parameters)) {
		meta.repeatableGroup = {
			parameters: parameter.repeatableGroup.parameters.map((sub) =>
				runtimeParameterToMeta(sub)
			)
		};
	}
	return meta;
}

function pluginOverview(plugin: RuntimePluginSchema): RuntimeMetaOverviewShape {
	return {
		requires: (plugin.requires ?? []).map((requirement) => ({
			plugin: requirement.id,
			version: requirement.version ?? ''
		})),
		plugin: plugin.title ?? plugin.id,
		author: plugin.author,
		link: plugin.link,
		version: plugin.version,
		deprecated: plugin.deprecated,
		desc: plugin.description,
		code: plugin.code,
		template: plugin.template,
		pluginId: typeof plugin.pluginId === 'string' ? plugin.pluginId : undefined,
		kind: 'plugin'
	};
}

function commandOverview(command: RuntimeCommandSchema): RuntimeMetaOverviewShape {
	return {
		requires: [],
		plugin: command.title ?? command.id,
		desc: command.description,
		code: command.code,
		groupId: command.groupId,
		template: command.template,
		pluginId: typeof command.pluginId === 'string' ? command.pluginId : undefined,
		kind: 'command'
	};
}

function scriptOverview(script: RuntimeScriptSchema): RuntimeMetaOverviewShape {
	return {
		requires: [],
		plugin: script.title ?? script.id,
		desc: script.description,
		code: script.code,
		template: script.template,
		pluginId: typeof script.pluginId === 'string' ? script.pluginId : undefined,
		kind: 'script'
	};
}

function buildMeta(
	overview: RuntimeMetaOverviewShape,
	parameters: RuntimeParameterSchema[] | undefined,
	fallbackValues?: Record<string, unknown>
): RuntimeMetaShape {
	return {
		overview,
		parameters: (parameters ?? []).map((parameter) =>
			runtimeParameterToMeta(parameter, fallbackValues)
		),
		manager: {
			states: {},
			update() {}
		},
		langMap: identityLangMap()
	};
}

export function buildRuntimeMetaMap(): Record<string, RuntimeMetaShape> {
	const map: Record<string, RuntimeMetaShape> = {};
	for (const plugin of activeRuntimePlugins()) {
		map[plugin.id] = buildMeta(pluginOverview(plugin), plugin.parameters, plugin.values);
	}
	for (const command of activeRuntimeCommands()) {
		map[command.id] = buildMeta(commandOverview(command), command.parameters);
	}
	for (const script of activeRuntimeScripts()) {
		map[script.id] = buildMeta(scriptOverview(script), script.parameters);
	}
	return map;
}

export function lookupRuntimeMeta(id: string): RuntimeMetaShape | undefined {
	return buildRuntimeMetaMap()[id];
}

export function runtimeMetaManifest(): { guidMap: Record<string, RuntimeMetaManifestEntry> } {
	return {
		guidMap: buildRuntimeMetaMap() as unknown as Record<string, RuntimeMetaManifestEntry>
	};
}

function cloneMetaValue<T>(value: T): T {
	if (Array.isArray(value)) return value.map((item) => cloneMetaValue(item)) as T;
	if (value && typeof value === 'object') {
		const prototype = Object.getPrototypeOf(value);
		if (prototype === Object.prototype || prototype === null) {
			const clone: Record<string, unknown> = {};
			for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
				clone[key] = cloneMetaValue(item);
			}
			return clone as T;
		}
	}
	return value;
}

function typeDefault(parameter: RuntimeMetaParameterShape): unknown {
	switch (parameter.type) {
		case 'boolean':
			return false;
		case 'number':
		case 'variable-number':
			return 0;
		case 'number[]':
		case 'string[]':
		case 'option[]':
		case 'param-list':
		case 'repeatable-group':
			return [];
		case 'color':
			return 'ffffffff';
		case 'option':
			return parameter.options?.[0] ?? '';
		default:
			return '';
	}
}

export function runtimeMetaParameterDefault(parameter: RuntimeMetaParameterShape): unknown {
	return cloneMetaValue(parameter.value ?? typeDefault(parameter));
}

function checkParameterValue(parameter: RuntimeMetaParameterShape, value: unknown): boolean {
	if (value === undefined || value === null) return false;
	switch (parameter.type) {
		case 'boolean':
			return typeof value === 'boolean';
		case 'string':
		case 'keycode':
		case 'color':
		case 'file':
		case 'variable':
		case 'attribute':
		case 'attribute-key':
		case 'attribute-group':
		case 'enum':
		case 'enum-value':
		case 'enum-group':
			return typeof value === 'string';
		case 'number':
			return typeof value === 'number' && Number.isFinite(value);
		case 'variable-number':
			return (
				(typeof value === 'number' && Number.isFinite(value)) ||
				typeof value === 'string' ||
				(typeof value === 'object' && !Array.isArray(value))
			);
		case 'option':
			return parameter.options?.some((option) => Object.is(option, value)) ?? true;
		case 'number[]':
			return (
				Array.isArray(value) &&
				value.every((item) => typeof item === 'number' && Number.isFinite(item))
			);
		case 'string[]':
			return Array.isArray(value) && value.every((item) => typeof item === 'string');
		case 'option[]':
			return (
				Array.isArray(value) &&
				(parameter.options
					? value.every((item) =>
							parameter.options!.some((option) => Object.is(option, item))
						)
					: true)
			);
		case 'param-list':
		case 'repeatable-group':
			return Array.isArray(value);
		default:
			return true;
	}
}

export function runtimeMetaParameterError(
	parameter: RuntimeMetaParameterShape,
	value: unknown
): string | null {
	const validate = parameter.validate;
	const empty = value === undefined || value === null || value === '';
	if (empty && validate?.notEmpty) return 'required';
	if (!empty && !checkParameterValue(parameter, value)) {
		return parameter.type === 'option' ? 'option' : 'type';
	}
	if (
		typeof value === 'number' &&
		(parameter.type === 'number' || parameter.type === 'variable-number')
	) {
		if (parameter.min !== undefined && value < parameter.min) return 'min';
		if (parameter.max !== undefined && value > parameter.max) return 'max';
	}
	if (typeof value === 'string') {
		if (validate?.minLength != null && value.length > 0 && value.length < validate.minLength)
			return 'minLength';
		if (validate?.maxLength != null && value.length > validate.maxLength) return 'maxLength';
		if (validate?.pattern && !validate.pattern.test(value)) return 'pattern';
	}
	return null;
}

export function createRuntimeParameterValues(
	meta: RuntimeMetaShape,
	source?: Record<string, unknown> | null
): Record<string, unknown> {
	const values: Record<string, unknown> = {};
	for (const parameter of meta.parameters) {
		const raw = source ? source[parameter.key] : undefined;
		values[parameter.key] = checkParameterValue(parameter, raw)
			? cloneMetaValue(raw)
			: runtimeMetaParameterDefault(parameter);
	}
	return values;
}

export function reconstructRuntimeScript(script: {
	id: string;
	parameters?: Record<string, unknown> | null;
}): boolean {
	const meta = buildRuntimeMetaMap()[script.id];
	if (!meta) return false;
	const source = script.parameters ?? {};
	const next = createRuntimeParameterValues(meta, source);
	if (runtimeParameterValuesEqual(source, next)) return false;
	script.parameters = next;
	return true;
}

export function checkValidateRuntimeParameter(
	parameter: RuntimeMetaParameterShape,
	value: unknown
): boolean {
	if (!parameter.validate) return true;
	const validate = parameter.validate;
	if (validate.notEmpty && (value === '' || value == null)) return false;
	if (
		validate.minLength != null &&
		typeof value === 'string' &&
		value.length < validate.minLength
	) {
		return false;
	}
	if (
		validate.maxLength != null &&
		typeof value === 'string' &&
		value.length > validate.maxLength
	) {
		return false;
	}
	if (validate.pattern && typeof value === 'string' && !validate.pattern.test(value)) {
		return false;
	}
	if (
		(parameter.type === 'number' || parameter.type === 'variable-number') &&
		typeof value === 'number'
	) {
		if (parameter.min !== undefined && value < parameter.min) return false;
		if (parameter.max !== undefined && value > parameter.max) return false;
	}
	if (
		parameter.type === 'option' &&
		parameter.options &&
		!parameter.options.some((option) => Object.is(option, value))
	) {
		return false;
	}
	return true;
}
