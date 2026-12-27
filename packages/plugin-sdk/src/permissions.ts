/**
 * 插件可申请的权限名称：
 * - `project:read`：读取当前工程信息与数据
 * - `project:write`：修改当前工程数据
 * - `project:files`：读取或写入当前工程目录内的文件
 * - `user:files`：访问用户选择的本地文件
 * - `clipboard`：读写系统剪贴板
 * - `network`：发起网络请求
 * - `shell`：打开外部链接或调用系统 shell
 * - `preview:run`：运行工程预览
 */
export type PluginPermission =
	| 'project:read'
	| 'project:write'
	| 'project:files'
	| 'user:files'
	| 'clipboard'
	| 'network'
	| 'shell'
	| 'preview:run';

/**
 * 当前 SDK 认识的全部插件权限名称。
 */
export const KNOWN_PERMISSIONS: readonly PluginPermission[] = [
	'project:read',
	'project:write',
	'project:files',
	'user:files',
	'clipboard',
	'network',
	'shell',
	'preview:run'
];

/**
 * 插件缺少所需权限时抛出的错误。
 */
export class CapabilityError extends Error {
	/**
	 * 缺失的权限名称。
	 */
	readonly permission: string;
	/**
	 * 发起请求的插件 id；来自宿主自身时为空。
	 */
	readonly pluginId: string | undefined;

	/**
	 * 创建权限错误。
	 * @param permission 缺失的权限名称
	 * @param pluginId 请求方插件 id
	 * @param detail 附加诊断信息
	 */
	constructor(permission: string, pluginId?: string, detail?: string) {
		super(
			`[yami] plugin${pluginId ? ` "${pluginId}"` : ''} lacks permission "${permission}"${detail ? ` (${detail})` : ''}`
		);
		this.name = 'CapabilityError';
		this.permission = permission;
		this.pluginId = pluginId;
	}
}

/**
 * 权限守卫接口，供宿主在调用受保护能力前检查插件权限。
 */
export interface CapabilityGuard {
	/**
	 * 检查是否拥有指定权限。
	 * @param permission 权限名称
	 * @returns 已授权时返回 `true`
	 */
	has(permission: string): boolean;
	/**
	 * 要求指定权限；缺少权限时抛出 `CapabilityError`。
	 * @param permission 权限名称
	 * @param detail 附加诊断信息
	 */
	require(permission: string, detail?: string): void;
}
