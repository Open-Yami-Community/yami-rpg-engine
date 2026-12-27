import type { Disposable } from './disposable.js';
import type { PluginPermission } from './permissions.js';
import type { PluginKind } from './version.js';
import type { CoreFacade } from './core.js';
import type {
	CommandContribution,
	InspectorField,
	InspectorSectionContribution,
	MenuContribution,
	SettingsContribution,
	StatusBarContribution,
	ViewContribution
} from './contributions.js';
import type { ContributionOf, ExtensionPointId } from './extension-points.js';

/**
 * 命令注册与执行 API。
 */
export interface CommandApi {
	/**
	 * 注册命令。
	 * @param command 命令贡献项
	 * @returns 用于注销该命令的 `Disposable`
	 */
	register(command: CommandContribution): Disposable;
	/**
	 * 执行指定命令。
	 * @param id 命令 id
	 * @param args 传给命令 `run` 函数的可选参数
	 * @returns 命令执行结果
	 */
	execute(id: string, args?: unknown): Promise<unknown>;
	/**
	 * 判断指定命令是否已经注册。
	 * @param id 命令 id
	 */
	has(id: string): boolean;
}

/**
 * 视图注册 API。
 */
export interface ViewsApi {
	/**
	 * 注册视图。
	 * @param view 视图贡献项
	 * @returns 用于注销该视图的 `Disposable`
	 */
	register(view: ViewContribution): Disposable;
	/**
	 * 列出已注册的全部视图贡献项。
	 */
	list(): readonly ViewContribution[];
}

/**
 * 检查器扩展 API，分别注册自定义字段与区块。
 */
export interface InspectorApi {
	/**
	 * 自定义检查器字段。
	 */
	fields: {
		/**
		 * 注册字段渲染器。
		 * @param field 字段贡献项
		 * @returns 用于注销该字段的 `Disposable`
		 */
		register(field: InspectorField): Disposable;
	};
	/**
	 * 检查器区块。
	 */
	sections: {
		/**
		 * 注册检查器区块。
		 * @param section 区块贡献项
		 * @returns 用于注销该区块的 `Disposable`
		 */
		register(section: InspectorSectionContribution): Disposable;
	};
}

/**
 * 菜单贡献 API。
 */
export interface MenusApi {
	/**
	 * 向指定菜单 slot 添加菜单项。
	 * @param slot 目标菜单 slot
	 * @param item 菜单项；`slot` 可在 `item` 中覆盖
	 * @returns 用于移除菜单项的 `Disposable`
	 */
	contribute(slot: string, item: Omit<MenuContribution, 'slot'> & { slot?: string }): Disposable;
}

/**
 * 状态栏贡献 API。
 */
export interface StatusBarApi {
	/**
	 * 添加一个状态栏项。
	 * @param item 状态栏项贡献
	 * @returns 用于移除该状态栏项的 `Disposable`
	 */
	contribute(item: StatusBarContribution): Disposable;
}

/**
 * 插件设置 API。
 */
export interface SettingsApi {
	/**
	 * 注册声明式设置项。
	 * @param setting 设置贡献项
	 * @returns 用于注销该设置项的 `Disposable`
	 */
	register(setting: SettingsContribution): Disposable;
	/**
	 * 读取插件已保存的设置值。
	 * @template T 返回值类型
	 * @param settingId 设置项 id
	 */
	get<T = Record<string, unknown>>(settingId: string): T;
}

/**
 * 插件持久化存储 API，按插件隔离数据。
 *
 * @example
 * ```ts
 * await ctx.storage.set('lastFile', 'Data/a.json');
 * const lastFile = await ctx.storage.get<string>('lastFile');
 * ```
 */
export interface PluginStorage {
	/**
	 * 读取指定键的值。
	 * @template T 值类型
	 * @param key 存储键
	 * @returns 已保存的值；不存在时返回 `undefined`
	 */
	get<T = unknown>(key: string): Promise<T | undefined>;
	/**
	 * 写入指定键的值。
	 * @param key 存储键
	 * @param value 要保存的值
	 */
	set(key: string, value: unknown): Promise<void>;
	/**
	 * 删除指定键。
	 * @param key 存储键
	 */
	delete(key: string): Promise<void>;
	/**
	 * 列出该插件已使用的全部存储键。
	 */
	keys(): Promise<string[]>;
}

/**
 * 插件国际化 API。
 *
 * @example
 * ```ts
 * ctx.i18n.addMessages('zh-CN', { 'my-plugin.greeting': '你好' });
 * ctx.i18n.t('my-plugin.greeting');
 * ```
 */
export interface PluginI18n {
	/**
	 * 按消息键翻译文本。
	 * @param key 消息键
	 * @param params 消息插值参数
	 * @returns 翻译后的文本；缺少词条时返回消息键
	 */
	t(key: string, params?: Record<string, unknown>): string;
	/**
	 * 为指定语言注册消息词条。
	 * @param locale 语言标识，例如 `zh-CN` 或 `en-US`
	 * @param messages 消息键到文本的映射
	 * @returns 用于移除这些词条的 `Disposable`
	 */
	addMessages(locale: string, messages: Record<string, string>): Disposable;
}

/**
 * 插件 UI 交互 API。
 */
export interface PluginUi {
	/**
	 * 在编辑器中显示通知消息。
	 * @param message 通知文本
	 * @param level 通知级别，默认 `info`
	 */
	notify(message: string, level?: 'info' | 'success' | 'warning' | 'error'): void;
}

/**
 * 插件日志 API。
 */
export interface PluginLogger {
	/**
	 * 输出普通信息日志。
	 * @param args 日志内容
	 */
	info(...args: unknown[]): void;
	/**
	 * 输出警告日志。
	 * @param args 日志内容
	 */
	warn(...args: unknown[]): void;
	/**
	 * 输出错误日志。
	 * @param args 日志内容
	 */
	error(...args: unknown[]): void;
}

/**
 * 当前插件的基本元信息。
 */
export interface PluginInfo {
	/**
	 * 插件唯一标识。
	 */
	readonly id: string;
	/**
	 * 插件类型。
	 */
	readonly kind: PluginKind;
	/**
	 * 插件联动的模板标识。
	 */
	readonly template?: string;
	/**
	 * 插件版本号。
	 */
	readonly version: string;
	/**
	 * 插件显示名称。
	 */
	readonly displayName: string;
	/**
	 * 插件说明。
	 */
	readonly description?: string;
	/**
	 * 是否为随编辑器内置的插件。
	 */
	readonly builtin: boolean;
	/**
	 * 插件来源标识，例如内置路径或已安装插件的来源目录。
	 */
	readonly source: string;
	/**
	 * 插件声明的权限列表。
	 */
	readonly permissions: readonly PluginPermission[];
}

/**
 * 插件可订阅的宿主事件表。
 */
export interface PluginEventMap {
	/**
	 * 工程打开后触发。
	 */
	'project:opened': {
		/** 工程名称。 */
		name: string;
		/** 工程根目录的绝对路径。 */
		path: string;
		/** 工程使用的模板标识。 */
		template?: string;
	};
	/**
	 * 工程关闭后触发。
	 */
	'project:closed': Record<string, never>;
	/**
	 * 工程保存后触发。
	 */
	'project:saved': {
		/** 工程名称。 */
		name: string;
		/** 工程根目录的绝对路径。 */
		path: string;
	};
	/**
	 * 任意命令执行后触发。
	 */
	'command:executed': {
		/** 被执行的命令 id。 */
		commandId: string;
		/** 执行命令的插件 id。 */
		pluginId: string;
	};
	/**
	 * 插件设置项变更后触发。
	 */
	'settings:changed': {
		/** 发生变更的设置项 id。 */
		settingId: string;
		/** 发生变更的字段名。 */
		key: string;
		/** 字段的新值。 */
		value: unknown;
	};
	/**
	 * 其他由宿主或插件自定义的事件。
	 */
	[event: string]: unknown;
}

/**
 * 提供给插件 `activate` 函数的上下文，封装插件元信息、宿主能力与扩展注册接口。
 * 插件停用时上下文会被释放，其注册的贡献与监听会自动清理。
 */
export interface PluginContext {
	/**
	 * 当前插件的元信息。
	 */
	readonly plugin: PluginInfo;
	/**
	 * 插件停用时触发的中止信号。
	 */
	readonly signal: AbortSignal;
	/**
	 * 编辑器核心门面。
	 */
	readonly core: CoreFacade;
	/**
	 * 命令注册与执行 API。
	 */
	readonly commands: CommandApi;
	/**
	 * 视图注册 API。
	 */
	readonly views: ViewsApi;
	/**
	 * 检查器扩展 API。
	 */
	readonly inspector: InspectorApi;
	/**
	 * 菜单贡献 API。
	 */
	readonly menus: MenusApi;
	/**
	 * 状态栏贡献 API。
	 */
	readonly statusBar: StatusBarApi;
	/**
	 * 设置注册与读取 API。
	 */
	readonly settings: SettingsApi;
	/**
	 * 插件持久化存储。
	 */
	readonly storage: PluginStorage;
	/**
	 * 国际化 API。
	 */
	readonly i18n: PluginI18n;
	/**
	 * 通知与 UI 交互 API。
	 */
	readonly ui: PluginUi;
	/**
	 * 日志 API。
	 */
	readonly log: PluginLogger;
	/**
	 * 注册扩展点贡献。注册结果会自动关联到当前插件生命周期。
	 * @template K 扩展点 id
	 * @param point 扩展点 id
	 * @param contribution 符合该扩展点契约的贡献项
	 * @returns 用于注销该贡献的 `Disposable`
	 */
	register<K extends ExtensionPointId>(point: K, contribution: ContributionOf<K>): Disposable;
	/**
	 * 订阅已知名称的宿主事件。
	 * @template K 事件名
	 * @param event 事件名
	 * @param listener 事件回调
	 * @returns 用于取消订阅的 `Disposable`
	 */
	on<K extends keyof PluginEventMap & string>(
		event: K,
		listener: (payload: PluginEventMap[K]) => void
	): Disposable;
	/**
	 * 订阅自定义名称的宿主事件。
	 * @param event 事件名
	 * @param listener 事件回调
	 * @returns 用于取消订阅的 `Disposable`
	 */
	on(event: string, listener: (payload: unknown) => void): Disposable;
	/**
	 * 释放当前插件上下文及其注册的全部资源。
	 */
	dispose(): void;
	/**
	 * 上下文是否已经释放。
	 */
	readonly disposed: boolean;
}

/**
 * 插件定义对象，包含激活与停用生命周期钩子。
 */
export interface PluginDefinition {
	/**
	 * 插件激活时调用；在此注册贡献、监听事件或初始化服务。
	 * @param ctx 插件上下文
	 */
	activate?: (ctx: PluginContext) => void | Promise<void>;
	/**
	 * 插件停用时调用；用于释放未通过上下文自动清理的资源。
	 * @param ctx 插件上下文
	 */
	deactivate?: (ctx: PluginContext) => void | Promise<void>;
	/**
	 * 其他自定义字段，宿主会原样保留。
	 */
	[key: string]: unknown;
}

/**
 * 定义插件对象并提供类型推断。
 *
 * @example
 * ```ts
 * import { definePlugin } from '@open-yami/plugin-sdk';
 * import { defineView } from '@open-yami/plugin-sdk/vue';
 *
 * export default definePlugin({
 *   activate(ctx) {
 *     ctx.commands.register({
 *       id: 'my-plugin.hello',
 *       title: 'Say Hello',
 *       run: () => ctx.ui.notify('Hello!', 'success')
 *     });
 *     ctx.views.register(
 *       defineView({
 *         id: 'my-plugin.panel',
 *         title: 'My Panel',
 *         component: () => import('./Panel.vue')
 *       })
 *     );
 *     ctx.on('project:opened', ({ name }) => ctx.log.info('Opened project:', name));
 *   }
 * });
 * ```
 * @param definition 插件生命周期定义
 * @returns 原样返回的插件定义
 */
export function definePlugin(definition: PluginDefinition): PluginDefinition {
	return definition;
}

/**
 * 判断一个值是否看起来像插件定义对象。
 * @param value 待判断的值
 * @returns 对象包含 `activate` 或 `deactivate` 函数，或为空对象时返回 `true`
 */
export function isPluginDefinition(value: unknown): value is PluginDefinition {
	if (!value || typeof value !== 'object') return false;
	const candidate = value as Record<string, unknown>;
	return (
		typeof candidate.activate === 'function' ||
		typeof candidate.deactivate === 'function' ||
		Object.keys(candidate).length === 0
	);
}
