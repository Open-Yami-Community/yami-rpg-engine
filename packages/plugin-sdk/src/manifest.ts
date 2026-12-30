import {
	PLUGIN_KINDS,
	PLUGIN_MANIFEST_VERSION,
	isPluginKind,
	isTemplateId,
	type PluginKind
} from './version.js';
import { KNOWN_PERMISSIONS, type PluginPermission } from './permissions.js';
import {
	EXTENSION_POINTS,
	OPTIONAL_ID_POINTS,
	type ExtensionPointId,
	type PluginContributions
} from './extension-points.js';
import { SEMVER_VERSION, satisfiesVersion } from './semver.js';

/**
 * 插件激活事件：
 * - `onStartup`：编辑器启动时激活
 * - `onProjectOpen`：打开工程后激活
 * - `onTemplate:<templateId>`：打开指定模板的工程时激活
 * - `onView:<viewId>`：打开指定视图时激活
 * - `onCommand:<commandId>`：执行指定命令时激活
 * - 其他以 `on` 开头的字符串：由宿主或扩展点自定义的激活事件
 */
export type ActivationEvent =
	| 'onStartup'
	| 'onProjectOpen'
	| `onTemplate:${string}`
	| `onView:${string}`
	| `onCommand:${string}`
	| (string & {});

/**
 * 插件运行环境兼容范围，对应编辑器、引擎核心与插件 API 的版本要求。
 */
export interface PluginEngines {
	/** 编辑器版本兼容范围（semver range，例如 `^1.0.0`）。 */
	editor?: string;
	/** 编辑器核心版本兼容范围（semver range）。 */
	core?: string;
	/** 插件 API 版本兼容范围；当前 API 版本为 `2.0.0`。 */
	pluginApi?: string;
}

/**
 * 插件 manifest v2 的完整结构，用于描述插件元信息、依赖、权限、激活事件与贡献点。
 *
 * @example
 * ```ts
 * import type { PluginManifest } from '@open-yami/plugin-sdk';
 *
 * export default {
 *   manifestVersion: 3,
 *   id: 'my-plugin',
 *   kind: 'editor',
 *   version: '1.0.0',
 *   displayName: 'My Plugin',
 *   activationEvents: ['onStartup'],
 *   contributes: {
 *     commands: [{ id: 'my-plugin.hello', title: 'Say Hello' }]
 *   }
 * } satisfies PluginManifest;
 * ```
 */
export interface PluginManifest {
	/** Manifest 版本，固定为 `3`。 */
	manifestVersion: number;
	/** 插件唯一标识，只能由小写字母、数字、点、下划线和短横线组成。 */
	id: string;
	/** 兼容字段，新包不再按 kind 区分能力。 */
	kind?: PluginKind;
	/** 联动的模板标识（例如 `template-arpg`）；声明运行时贡献时必填。 */
	template?: string;
	/** 插件语义化版本，格式为 `x.y.z`。 */
	version: string;
	/** 扩展窗口中展示的插件名称；缺省时使用 `id`。 */
	displayName?: string;
	/** 扩展窗口中展示的插件说明。 */
	description?: string;
	/** 插件作者或维护者。 */
	author?: string;
	/** 插件主页或源码仓库地址。 */
	homepage?: string;
	/** 插件运行所需的编辑器 / 核心 / 插件 API 版本范围。 */
	engines?: PluginEngines;
	/** 插件声明的权限列表；访问项目、文件、网络或宿主能力前需要声明。 */
	permissions?: PluginPermission[];
	/** 懒激活事件列表，例如 `onStartup`、`onCommand:<id>`、`onView:<id>` 或 `onTemplate:<id>`。 */
	activationEvents?: ActivationEvent[];
	/** 开发态源码入口相对路径，默认 `src/index.ts`；不会写入构建产物 manifest。 */
	devEntry?: string;
	/** `displayName` 的 i18n 消息键。 */
	displayNameKey?: string;
	/** `description` 的 i18n 消息键。 */
	descriptionKey?: string;
	/** 必选插件依赖映射：插件 id → 版本范围。 */
	dependencies?: Record<string, string>;
	/** 可选插件依赖映射：插件 id → 版本范围；缺失时不阻止插件加载。 */
	optionalDependencies?: Record<string, string>;
	/** 构建产物入口路径：`editor`、`style`、`runtime`。 */
	entries?: PluginEntries;
	/** 声明式贡献点集合；插件激活前即可被扩展窗口索引。键为扩展点 id，例如 `commands`、`views`、`settings`、`runtime.commandGroups`。 */
	contributes?: PluginContributions;
	/** 预留扩展字段；未知字段会被保留。 */
	[key: string]: unknown;
}

export interface PluginEntries {
	editor?: string;
	style?: string;
	runtime?: string;
	[k: string]: string | undefined;
}

/**
 * manifest 校验过程中发现的一条问题。
 */
export interface ManifestIssue {
	/**
	 * 出问题的字段路径，根级问题为空字符串。
	 */
	path: string;
	/**
	 * 问题的可读说明。
	 */
	message: string;
	/**
	 * 问题严重级别；`error` 会导致校验失败，`warning` 仅作提示。
	 */
	severity: 'error' | 'warning';
}

/**
 * manifest 校验结果。
 */
export interface ManifestValidationResult {
	/**
	 * 是否存在阻止插件加载的错误；仅包含 warning 时为 `true`。
	 */
	ok: boolean;
	/**
	 * 校验发现的全部错误与警告。
	 */
	issues: ManifestIssue[];
}

/**
 * 从 `package.json` 内容的 `yami.plugin` 字段读取 manifest。
 *
 * @example
 * ```ts
 * import { readManifestFromPackage } from '@open-yami/plugin-sdk';
 *
 * const manifest = readManifestFromPackage({
 *   yami: {
 *     plugin: { manifestVersion: 3, id: 'my-plugin', kind: 'editor', version: '1.0.0' }
 *   }
 * });
 * ```
 * @param pkg 解析后的 `package.json` 对象
 * @returns manifest 对象；字段不存在或格式无效时返回 `undefined`
 */
export function readManifestFromPackage(pkg: unknown): unknown {
	if (!pkg || typeof pkg !== 'object') return undefined;
	const yami = (pkg as { yami?: unknown }).yami;
	if (!yami || typeof yami !== 'object') return undefined;
	const holder = yami as { plugin?: unknown };
	if (!holder.plugin || typeof holder.plugin !== 'object') return undefined;
	return holder.plugin;
}

/**
 * 读取 manifest 中声明的 `manifestVersion`。
 * @param manifest 待读取的 manifest 值
 * @returns 数值类型的版本号；未声明或不是数字时返回 `undefined`
 */
export function pluginManifestVersion(manifest: unknown): number | undefined {
	if (!manifest || typeof manifest !== 'object') return undefined;
	const value = (manifest as { manifestVersion?: unknown }).manifestVersion;
	return typeof value === 'number' ? value : undefined;
}

/**
 * 插件 id 的合法格式：以小写字母或数字开头，只包含小写字母、数字、点、下划线和短横线。
 */
export const PLUGIN_IDS = /^[a-z0-9][a-z0-9._-]*$/;

/**
 * 判断一个值是否为合法的插件 id。
 * @param value 待判断的值
 * @returns 值是否为长度不超过 100 且符合插件 id 格式的字符串
 */
export function isPluginId(value: unknown): value is string {
	return (
		typeof value === 'string' &&
		value.length > 0 &&
		value.length <= 100 &&
		PLUGIN_IDS.test(value)
	);
}

const RUNTIME_POINTS = [
	'runtime.plugins',
	'runtime.commands',
	'runtime.commandGroups',
	'runtime.scripts',
	'runtime.systems'
] as const;

export function hasRuntimeContributions(manifest: PluginManifest): boolean {
	const contributes = manifest.contributes;
	if (!contributes) return false;
	return RUNTIME_POINTS.some((point) => {
		const entries = contributes[point];
		return Array.isArray(entries) && entries.length > 0;
	});
}

export function derivePluginKind(manifest: PluginManifest): PluginKind {
	const hasEditor = typeof manifest.entries?.editor === 'string';
	const hasRuntime =
		typeof manifest.entries?.runtime === 'string' || hasRuntimeContributions(manifest);
	if (hasEditor && hasRuntime) return 'extension';
	if (hasRuntime) return 'runtime';
	if (hasEditor) return 'editor';
	return manifest.kind && isPluginKind(manifest.kind) ? manifest.kind : 'extension';
}

function issue(
	issues: ManifestIssue[],
	path: string,
	message: string,
	severity: ManifestIssue['severity'] = 'error'
): void {
	issues.push({ path, message, severity });
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateStringRecord(value: unknown, path: string, issues: ManifestIssue[]): void {
	if (value === undefined) return;
	if (!isRecord(value)) {
		issue(issues, path, '必须是 { 名称: 字符串 } 对象');
		return;
	}
	for (const [key, entry] of Object.entries(value)) {
		if (typeof entry !== 'string') issue(issues, `${path}.${key}`, '必须是非空字符串');
	}
}

/**
 * 校验 manifest 的字段、类型、权限、激活事件与贡献项结构。
 *
 * @example
 * ```ts
 * import { validateManifest } from '@open-yami/plugin-sdk';
 *
 * const result = validateManifest(manifest);
 * if (!result.ok) {
 *   console.error(result.issues);
 * }
 * ```
 * @param raw 待校验的 manifest（通常来自 `ymext.config`、`package.json` 或安装包）
 * @returns 校验结果，包含全部错误与警告
 */
export function validateManifest(raw: unknown): ManifestValidationResult {
	const issues: ManifestIssue[] = [];
	if (!isRecord(raw)) {
		issue(issues, '', 'manifest 必须是对象');
		return { ok: false, issues };
	}
	const manifest = raw;

	if (manifest.manifestVersion !== PLUGIN_MANIFEST_VERSION) {
		issue(issues, 'manifestVersion', `仅支持 manifestVersion ${PLUGIN_MANIFEST_VERSION}`);
	}
	if (!isPluginId(manifest.id)) {
		issue(issues, 'id', '插件 id 必须是小写字母/数字/点/下划线/短横线组成的非空字符串');
	}
	if (manifest.kind !== undefined && !isPluginKind(manifest.kind)) {
		issue(issues, 'kind', `kind 必须是 ${PLUGIN_KINDS.join(' / ')} 之一`);
	}
	if (manifest.template !== undefined && !isTemplateId(manifest.template)) {
		issue(issues, 'template', 'template 必须是合法模板标识');
	}
	if (typeof manifest.version !== 'string' || !SEMVER_VERSION.test(manifest.version)) {
		issue(issues, 'version', 'version 必须是合法的 x.y.z 语义化版本');
	}
	for (const field of ['displayName', 'description', 'author', 'homepage'] as const) {
		if (manifest[field] !== undefined && typeof manifest[field] !== 'string') {
			issue(issues, field, '必须是字符串');
		}
	}
	if (manifest.engines !== undefined) {
		if (!isRecord(manifest.engines)) {
			issue(issues, 'engines', '必须是对象');
		} else {
			for (const [key, range] of Object.entries(manifest.engines)) {
				if (typeof range !== 'string')
					issue(issues, `engines.${key}`, '必须是版本范围字符串');
			}
		}
	}
	if (manifest.permissions !== undefined) {
		if (!Array.isArray(manifest.permissions)) {
			issue(issues, 'permissions', '必须是权限名称数组');
		} else {
			for (const permission of manifest.permissions) {
				if (
					typeof permission !== 'string' ||
					!KNOWN_PERMISSIONS.includes(permission as PluginPermission)
				) {
					issue(issues, 'permissions', `未知权限 "${String(permission)}"`);
				}
			}
		}
	}
	if (manifest.activationEvents !== undefined) {
		if (!Array.isArray(manifest.activationEvents)) {
			issue(issues, 'activationEvents', '必须是激活事件数组');
		} else {
			for (const event of manifest.activationEvents) {
				if (typeof event !== 'string' || (event !== '*' && !event.startsWith('on'))) {
					issue(issues, 'activationEvents', `未知激活事件 "${String(event)}"`);
				}
			}
		}
	}
	validateStringRecord(manifest.dependencies, 'dependencies', issues);
	validateStringRecord(manifest.optionalDependencies, 'optionalDependencies', issues);
	if (manifest.entries !== undefined) {
		if (!isRecord(manifest.entries)) {
			issue(issues, 'entries', '必须是入口映射对象');
		} else {
			for (const key of ['editor', 'style', 'runtime'] as const) {
				const value = manifest.entries[key];
				if (value !== undefined && (typeof value !== 'string' || value.length === 0)) {
					issue(issues, `entries.${key}`, '必须是非空路径字符串');
				}
			}
			if (manifest.entries.template !== undefined) {
				issue(issues, 'entries.template', 'manifest v3 不再支持 entries.template');
			}
		}
	}
	const contributesRecord = isRecord(manifest.contributes) ? manifest.contributes : {};
	const runtimeContributions = RUNTIME_POINTS.some((point) => {
		const entries = contributesRecord[point];
		return Array.isArray(entries) && entries.length > 0;
	});
	if (runtimeContributions) {
		if (!isRecord(manifest.entries) || typeof manifest.entries.runtime !== 'string') {
			issue(issues, 'entries.runtime', '声明运行时贡献的扩展包必须提供 entries.runtime');
		}
		if (!isTemplateId(manifest.template)) {
			issue(issues, 'template', '声明运行时贡献的扩展包必须声明合法的 template');
		}
	}

	if (manifest.contributes !== undefined) {
		if (!isRecord(manifest.contributes)) {
			issue(issues, 'contributes', '必须是对象');
		} else {
			for (const [point, contributions] of Object.entries(manifest.contributes)) {
				if (!EXTENSION_POINTS.includes(point as ExtensionPointId)) {
					issue(issues, `contributes.${point}`, '未知扩展点，已忽略', 'warning');
					continue;
				}
				if (!Array.isArray(contributions)) {
					issue(issues, `contributes.${point}`, '必须是贡献数组');
					continue;
				}
				const seen = new Set<string>();
				for (const [index, contribution] of contributions.entries()) {
					const path = `contributes.${point}[${index}]`;
					if (!isRecord(contribution)) {
						issue(issues, path, '贡献项必须是对象');
						continue;
					}
					const key = contributionKey(point as ExtensionPointId, contribution);
					if (key === null) {
						issue(
							issues,
							path,
							`缺少必填的 "${point === 'inspector.fields' ? 'type' : 'id'}"`
						);
					} else if (seen.has(key)) {
						issue(issues, path, `贡献 id/type "${key}" 重复`);
					} else {
						seen.add(key);
					}
					if (point === 'settings') {
						const schema = contribution.schema;
						if (!isRecord(schema) || !isRecord(schema.properties)) {
							issue(
								issues,
								`${path}.schema`,
								'settings 贡献必须带 schema.properties'
							);
						} else {
							for (const [property, propertySchema] of Object.entries(
								schema.properties
							)) {
								if (!isRecord(propertySchema)) {
									issue(
										issues,
										`${path}.schema.properties.${property}`,
										'字段 schema 必须是对象'
									);
								} else if (
									typeof propertySchema.type !== 'string' ||
									!['string', 'number', 'boolean', 'select', 'custom'].includes(
										propertySchema.type
									)
								) {
									issue(
										issues,
										`${path}.schema.properties.${property}.type`,
										'不支持的字段类型'
									);
								} else if (
									propertySchema.type === 'custom' &&
									(typeof propertySchema.fieldType !== 'string' ||
										propertySchema.fieldType.length === 0)
								) {
									issue(
										issues,
										`${path}.schema.properties.${property}.fieldType`,
										'custom 字段必须声明 fieldType（对应 inspector.fields 的 type）'
									);
								}
							}
						}
					}
					if (point === 'runtime.commandGroups' && contribution.commands !== undefined) {
						if (!Array.isArray(contribution.commands)) {
							issue(issues, `${path}.commands`, '指令组 commands 必须是数组');
						} else {
							const commandIds = new Set<string>();
							for (const [commandIndex, command] of contribution.commands.entries()) {
								const commandPath = `${path}.commands[${commandIndex}]`;
								if (!isRecord(command)) {
									issue(issues, commandPath, '指令贡献必须是对象');
									continue;
								}
								if (typeof command.id !== 'string' || command.id.length === 0) {
									issue(issues, `${commandPath}.id`, '指令必须声明 id');
								} else if (commandIds.has(command.id)) {
									issue(
										issues,
										`${commandPath}.id`,
										`指令 id "${command.id}" 重复`
									);
								} else {
									commandIds.add(command.id);
								}
							}
						}
					}
					if (point === 'menus' && typeof contribution.slot !== 'string') {
						issue(issues, `${path}.slot`, 'menus 贡献必须声明 slot');
					}
					if (
						(point === 'views' ||
							point === 'overlays' ||
							point === 'settings.sections') &&
						contribution.component !== undefined &&
						typeof contribution.component !== 'string'
					) {
						issue(
							issues,
							`${path}.component`,
							'声明式视图不能携带代码组件，请在 activate 中注册',
							'warning'
						);
					}
				}
			}
		}
	}

	return { ok: !issues.some((entry) => entry.severity === 'error'), issues };
}

/**
 * 提取贡献项在所属扩展点内的唯一键。
 * `inspector.fields` 使用 `type`，其余扩展点使用 `id`；允许省略 id 的扩展点返回 `null`。
 * @param point 扩展点 id
 * @param contribution 待提取的贡献项
 * @returns 唯一键；无法提取时返回 `null`
 */
export function contributionKey(point: ExtensionPointId, contribution: unknown): string | null {
	if (!isRecord(contribution)) return null;
	if (point === 'inspector.fields') {
		const type = contribution.type;
		return typeof type === 'string' && type.length > 0 ? type : null;
	}
	const id = contribution.id;
	if (typeof id === 'string' && id.length > 0) return id;
	if (OPTIONAL_ID_POINTS.includes(point)) return null;
	return null;
}

/**
 * 按当前编辑器、核心与插件 API 版本校验 manifest 的 `engines` 兼容范围。
 *
 * @example
 * ```ts
 * import { validateEngines } from '@open-yami/plugin-sdk';
 *
 * const issues = validateEngines(manifest, { editor: '1.1.0', pluginApi: '2.0.0' });
 * if (issues.length > 0) {
 *   console.warn(issues);
 * }
 * ```
 * @param manifest 插件 manifest
 * @param versions 当前运行环境的版本信息
 * @returns 不满足兼容范围时产生的 issue 列表
 */
export function validateEngines(
	manifest: PluginManifest,
	versions: { editor?: string; core?: string; pluginApi?: string }
): ManifestIssue[] {
	const issues: ManifestIssue[] = [];
	const engines = manifest.engines ?? {};
	const checks: Array<[keyof PluginEngines, string | undefined]> = [
		['editor', versions.editor],
		['core', versions.core],
		['pluginApi', versions.pluginApi]
	];
	for (const [engine, current] of checks) {
		const range = engines[engine];
		if (!range || !current) continue;
		if (!satisfiesVersion(current, range)) {
			issue(issues, `engines.${engine}`, `需要 ${range}，当前为 ${current}`);
		}
	}
	return issues;
}
