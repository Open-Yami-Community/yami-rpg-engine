import type {
	RuntimeParameterOption,
	RuntimeParameterSchema,
	RuntimePluginSchema
} from '@open-yami/plugin-sdk';

export interface RuntimeParameterSource {
	key: string;
	type: string;
	value?: unknown;
	group?: string | null;
	options?: Array<string | number | boolean>;
	dataItems?: Array<{ name: string; value: unknown }>;
	min?: number;
	max?: number;
	decimals?: number;
	filter?: string;
	repeatableGroup?: { parameters: RuntimeParameterSource[] };
	alias?: string;
	desc?: string;
	placeholder?: string;
	readonly?: boolean;
	hidden?: boolean;
	validate?: {
		pattern?: RegExp | null;
		notEmpty?: boolean | null;
		minLength?: number;
		maxLength?: number;
	};
	[k: string]: unknown;
}

export interface RuntimePluginMetaSource {
	overview?: {
		requires?: Array<{ plugin: string; version: string }>;
		plugin?: string;
		author?: string;
		link?: string;
		version?: string;
		deprecated?: string | boolean;
		desc?: string;
		code?: string;
	};
	parameters?: RuntimeParameterSource[];
}

export interface RuntimePluginItemSource {
	id: string;
	enabled?: boolean;
	parameters?: Record<string, unknown>;
}

export interface RuntimeProjectPluginItem {
	id: string;
	enabled?: boolean;
	parameters?: Record<string, unknown>;
}

export type RuntimeParameterIssue =
	| 'required'
	| 'type'
	| 'option'
	| 'min'
	| 'max'
	| 'minLength'
	| 'maxLength'
	| 'pattern';

function cloneFieldValue<T>(value: T): T {
	if (Array.isArray(value)) return value.map((item) => cloneFieldValue(item)) as T;
	if (value && typeof value === 'object') {
		const prototype = Object.getPrototypeOf(value);
		if (prototype === Object.prototype || prototype === null) {
			const clone: Record<string, unknown> = {};
			for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
				clone[key] = cloneFieldValue(item);
			}
			return clone as T;
		}
	}
	return value;
}

function sameFieldValue(left: unknown, right: unknown): boolean {
	if (Object.is(left, right)) return true;
	if (Array.isArray(left) && Array.isArray(right)) {
		return (
			left.length === right.length &&
			left.every((item, index) => sameFieldValue(item, right[index]))
		);
	}
	if (
		left &&
		right &&
		typeof left === 'object' &&
		typeof right === 'object' &&
		!Array.isArray(left) &&
		!Array.isArray(right)
	) {
		const leftKeys = Object.keys(left);
		const rightKeys = Object.keys(right);
		return (
			leftKeys.length === rightKeys.length &&
			leftKeys.every(
				(key) =>
					key in right &&
					sameFieldValue(
						(left as Record<string, unknown>)[key],
						(right as Record<string, unknown>)[key]
					)
			)
		);
	}
	return false;
}

export function runtimeParameterValuesEqual(
	left: Record<string, unknown> | undefined | null,
	right: Record<string, unknown> | undefined | null
): boolean {
	if (left === right) return true;
	if (!left || !right) return false;
	const keys = Object.keys(right);
	return (
		Object.keys(left).length === keys.length &&
		keys.every((key) => key in left && sameFieldValue(left[key], right[key]))
	);
}

export function parameterOptionValues(parameter: RuntimeParameterSchema): unknown[] | undefined {
	return parameter.options?.map((option) => option.value);
}

export function parameterTypeDefault(parameter: RuntimeParameterSchema): unknown {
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
			return parameter.options?.[0]?.value ?? '';
		default:
			return '';
	}
}

export function parameterDefaultValue(parameter: RuntimeParameterSchema): unknown {
	const explicit = parameter.value !== undefined ? parameter.value : parameter.default;
	if (explicit === undefined || explicit === null) return parameterTypeDefault(parameter);
	return cloneFieldValue(explicit);
}

function isStringParameter(type: string): boolean {
	switch (type) {
		case 'string':
		case 'keycode':
		case 'color':
		case 'file':
		case 'image':
		case 'audio':
		case 'variable':
		case 'attribute':
		case 'attribute-key':
		case 'attribute-group':
		case 'enum':
		case 'enum-value':
		case 'enum-group':
		case 'actor':
		case 'region':
		case 'light':
		case 'animation':
		case 'particle':
		case 'parallax':
		case 'tilemap':
		case 'element':
		case 'element-id':
			return true;
		default:
			return false;
	}
}

export function isParameterTypeCompatible(
	parameter: RuntimeParameterSchema,
	value: unknown
): boolean {
	if (value === undefined || value === null) return false;
	switch (parameter.type) {
		case 'boolean':
			return typeof value === 'boolean';
		case 'number':
			return typeof value === 'number' && Number.isFinite(value);
		case 'variable-number':
			return (
				(typeof value === 'number' && Number.isFinite(value)) ||
				typeof value === 'string' ||
				(typeof value === 'object' && !Array.isArray(value))
			);
		case 'option': {
			const options = parameterOptionValues(parameter);
			return options ? options.some((option) => Object.is(option, value)) : true;
		}
		case 'number[]':
			return (
				Array.isArray(value) &&
				value.every((item) => typeof item === 'number' && Number.isFinite(item))
			);
		case 'string[]':
			return Array.isArray(value) && value.every((item) => typeof item === 'string');
		case 'option[]': {
			const options = parameterOptionValues(parameter);
			return (
				Array.isArray(value) &&
				(options
					? value.every((item) => options.some((option) => Object.is(option, item)))
					: true)
			);
		}
		case 'param-list':
		case 'repeatable-group':
			return Array.isArray(value);
		default:
			return isStringParameter(parameter.type) ? typeof value === 'string' : true;
	}
}

export function validateRuntimeParameter(
	parameter: RuntimeParameterSchema,
	value: unknown
): RuntimeParameterIssue | null {
	const empty = value === undefined || value === null || value === '';
	const required = parameter.required === true;
	if (empty) {
		if (required) return 'required';
		if (value === undefined || value === null) {
			return parameter.type === 'boolean' || parameter.type === 'param-list' ? 'type' : null;
		}
		if (parameter.type !== 'string' && !isStringParameter(parameter.type)) return 'type';
	} else if (parameter.type === 'option' && !isParameterTypeCompatible(parameter, value)) {
		return 'option';
	} else if (!isParameterTypeCompatible(parameter, value)) {
		return 'type';
	}
	if (parameter.type === 'number' || parameter.type === 'variable-number') {
		const numeric = typeof value === 'number' ? value : Number(value);
		if (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) {
			if (Number.isFinite(numeric)) {
				if (parameter.minimum !== undefined && numeric < parameter.minimum) return 'min';
				if (parameter.maximum !== undefined && numeric > parameter.maximum) return 'max';
			}
		}
	}
	if (typeof value === 'string') {
		if (
			parameter.minLength !== undefined &&
			value.length > 0 &&
			value.length < parameter.minLength
		)
			return 'minLength';
		if (parameter.maxLength !== undefined && value.length > parameter.maxLength)
			return 'maxLength';
		if (parameter.pattern) {
			try {
				if (!new RegExp(parameter.pattern).test(value)) return 'pattern';
			} catch {
				return null;
			}
		}
	}
	return null;
}

export function normalizeRuntimeParameterValue(
	parameter: RuntimeParameterSchema,
	value: unknown
): unknown {
	if (isParameterTypeCompatible(parameter, value)) return cloneFieldValue(value);
	return parameterDefaultValue(parameter);
}

export function normalizeRuntimePluginValues(
	plugin: RuntimePluginSchema,
	stored?: Record<string, unknown> | null
): Record<string, unknown> {
	const values: Record<string, unknown> = {};
	for (const parameter of plugin.parameters ?? []) {
		const source = stored && parameter.key in stored ? stored[parameter.key] : undefined;
		if (isParameterTypeCompatible(parameter, source)) {
			values[parameter.key] = cloneFieldValue(source);
			continue;
		}
		const provided =
			plugin.values && parameter.key in plugin.values
				? plugin.values[parameter.key]
				: undefined;
		if (isParameterTypeCompatible(parameter, provided)) {
			values[parameter.key] = cloneFieldValue(provided);
			continue;
		}
		values[parameter.key] = parameterDefaultValue(parameter);
	}
	return values;
}

export function syncRuntimeProjectPlugins(
	plugins: RuntimePluginSchema[],
	items: RuntimeProjectPluginItem[]
): boolean {
	let changed = false;
	for (const plugin of plugins) {
		let item = items.find((entry) => entry.id === plugin.id);
		if (!item) {
			item = {
				id: plugin.id,
				enabled: plugin.enabled !== false,
				parameters: normalizeRuntimePluginValues(plugin)
			};
			items.push(item);
			changed = true;
			continue;
		}
		if (item.enabled === undefined) {
			item.enabled = plugin.enabled !== false;
			changed = true;
		}
		const normalized = normalizeRuntimePluginValues(plugin, item.parameters);
		if (!runtimeParameterValuesEqual(item.parameters, normalized)) {
			item.parameters = normalized;
			changed = true;
		}
	}
	return changed;
}

function parameterOptions(parameter: RuntimeParameterSource): RuntimeParameterOption[] | undefined {
	if (Array.isArray(parameter.dataItems) && parameter.dataItems.length > 0) {
		return parameter.dataItems.map((item) => ({
			label: item.name,
			value: item.value as string | number | boolean
		}));
	}
	if (Array.isArray(parameter.options) && parameter.options.length > 0) {
		return parameter.options.map((value) => ({
			label: String(value),
			value
		}));
	}
	return undefined;
}

export function parameterToRuntimeSchema(
	parameter: RuntimeParameterSource
): RuntimeParameterSchema {
	const schema: RuntimeParameterSchema = {
		key: parameter.key,
		type: parameter.type,
		title: parameter.alias ?? parameter.key,
		description: parameter.desc,
		group: parameter.group ?? null,
		alias: parameter.alias,
		default: parameter.value,
		value: parameter.value,
		options: parameterOptions(parameter),
		minimum: parameter.min,
		maximum: parameter.max,
		decimals: parameter.decimals,
		pattern: parameter.validate?.pattern?.source,
		required: parameter.validate?.notEmpty ?? undefined,
		minLength: parameter.validate?.minLength,
		maxLength: parameter.validate?.maxLength,
		readonly: parameter.readonly,
		hidden: parameter.hidden,
		placeholder: parameter.placeholder,
		filter: parameter.filter
	};
	if (parameter.type.endsWith('[]') || parameter.type === 'repeatable-group') {
		schema.itemType = parameter.type.endsWith('[]')
			? parameter.type.slice(0, -2)
			: 'repeatable-group';
	}
	if (parameter.repeatableGroup && Array.isArray(parameter.repeatableGroup.parameters)) {
		schema.repeatableGroup = {
			parameters: parameter.repeatableGroup.parameters.map(parameterToRuntimeSchema)
		};
	}
	return schema;
}

export function metaToRuntimePlugin(input: {
	item: RuntimePluginItemSource;
	meta?: RuntimePluginMetaSource | null;
	title?: string;
	order?: number;
}): RuntimePluginSchema {
	const { item, meta } = input;
	const overview = meta?.overview ?? {};
	const parameters = (meta?.parameters ?? []).map(parameterToRuntimeSchema);
	const plugin: RuntimePluginSchema = {
		id: item.id,
		title: input.title ?? item.id,
		description: overview.desc,
		author: overview.author,
		version: overview.version,
		link: overview.link,
		deprecated: overview.deprecated,
		enabled: item.enabled !== false,
		requires: (overview.requires ?? []).map((requirement) => ({
			id: requirement.plugin,
			version: requirement.version
		})),
		parameters,
		values: item.parameters ? { ...item.parameters } : {},
		code: overview.code,
		order: input.order
	};
	if (overview.plugin) plugin.title = overview.plugin;
	return plugin;
}

export interface RuntimeFieldDescriptor {
	key: string;
	kind: 'string' | 'number' | 'boolean' | 'select' | 'color' | 'param-list' | 'custom';
	title: string;
	description?: string;
	default?: unknown;
	options?: RuntimeParameterOption[];
	minimum?: number;
	maximum?: number;
	step?: number;
	decimals?: number;
	placeholder?: string;
	fieldType?: string;
	readonly?: boolean;
	hidden?: boolean;
	group?: string | null;
	required?: boolean;
	pattern?: string;
	minLength?: number;
	maxLength?: number;
	prefix?: string;
	suffix?: string;
	wrap?: boolean;
}

export function parameterToFieldDescriptor(
	parameter: RuntimeParameterSchema
): RuntimeFieldDescriptor {
	const defaultValue = parameterDefaultValue(parameter);
	const descriptor: RuntimeFieldDescriptor = {
		key: parameter.key,
		kind: 'custom',
		title: parameter.title ?? parameter.alias ?? parameter.key,
		description: parameter.description,
		default: defaultValue,
		readonly: parameter.readonly === true,
		hidden: parameter.hidden === true,
		group: parameter.group ?? null,
		required: parameter.required === true,
		pattern: parameter.pattern,
		minLength: parameter.minLength,
		maxLength: parameter.maxLength,
		placeholder: parameter.placeholder,
		prefix: parameter.prefix,
		suffix: parameter.suffix,
		wrap: parameter.wrap === true
	};
	switch (parameter.type) {
		case 'boolean':
			descriptor.kind = 'boolean';
			descriptor.default = defaultValue === true;
			break;
		case 'number':
		case 'variable-number':
			descriptor.kind = 'number';
			descriptor.minimum = parameter.minimum;
			descriptor.maximum = parameter.maximum;
			descriptor.step =
				parameter.step ??
				(parameter.decimals !== undefined ? 1 / 10 ** parameter.decimals : undefined);
			descriptor.decimals = parameter.decimals;
			break;
		case 'option':
			descriptor.kind = 'select';
			descriptor.options = parameter.options;
			break;
		case 'color':
			descriptor.kind = 'color';
			break;
		case 'param-list':
			descriptor.kind = 'param-list';
			descriptor.default = Array.isArray(defaultValue) ? defaultValue : [];
			break;
		case 'string':
		case 'keycode':
		case 'file':
		case 'variable':
		case 'attribute':
		case 'attribute-key':
		case 'attribute-group':
		case 'enum':
		case 'enum-value':
		case 'enum-group':
			descriptor.kind = 'string';
			break;
		default:
			descriptor.kind = 'custom';
			descriptor.fieldType = parameter.type;
	}
	return descriptor;
}
