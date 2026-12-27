/**
 * 当前插件 API 版本号，用于 `engines.pluginApi` 兼容检查。
 */
export const PLUGIN_API_VERSION = '2.0.0';

/**
 * 当前插件 manifest 结构版本；`PluginManifest.manifestVersion` 必须与此值一致。
 */
export const PLUGIN_MANIFEST_VERSION = 2;

/**
 * 插件类型：
 * - `editor`：编辑器扩展，提供视图、命令、设置等编辑器能力
 * - `runtime`：随模板工程运行时加载的插件
 * - `command`：向模板运行时提供指令
 * - `script`：向模板运行时提供脚本
 */
export type PluginKind = 'editor' | 'runtime' | 'command' | 'script';

/**
 * 受支持的插件类型列表。
 */
export const PLUGIN_KINDS: readonly PluginKind[] = ['editor', 'runtime', 'command', 'script'];

/**
 * 模板标识格式：以小写字母或数字开头，只包含小写字母、数字、点、下划线和短横线。
 */
export const TEMPLATE_IDS = /^[a-z0-9][a-z0-9._-]*$/;

/**
 * 判断一个值是否为受支持的插件类型。
 * @param value 待判断的值
 * @returns 值是否为 `PluginKind`
 */
export function isPluginKind(value: unknown): value is PluginKind {
	return typeof value === 'string' && PLUGIN_KINDS.includes(value as PluginKind);
}

/**
 * 判断一个值是否为合法的模板标识。
 * @param value 待判断的值
 * @returns 值是否为长度不超过 100 且符合模板标识格式的字符串
 */
export function isTemplateId(value: unknown): value is string {
	return (
		typeof value === 'string' &&
		value.length > 0 &&
		value.length <= 100 &&
		TEMPLATE_IDS.test(value)
	);
}

/**
 * 判断插件类型是否必须与模板联动。
 * @param kind 插件类型
 * @returns `runtime`、`command` 与 `script` 类型返回 `true`
 */
export function isTemplateLinkedKind(kind: PluginKind): boolean {
	return kind === 'runtime' || kind === 'command' || kind === 'script';
}
