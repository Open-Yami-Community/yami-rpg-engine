/**
 * Yami 编辑器扩展插件 SDK 主入口。
 *
 * 导出 manifest 契约、扩展点映射、插件上下文、生命周期工具、权限定义与语义化版本辅助函数。
 */
export * from './version.js';
export * from './disposable.js';
export * from './permissions.js';
export * from './core.js';
export * from './contributions.js';
export * from './runtime.js';
export * from './extension-points.js';
export * from './manifest.js';
export { parseVersion, compareVersions, satisfiesVersion } from './semver.js';
export * from './context.js';
