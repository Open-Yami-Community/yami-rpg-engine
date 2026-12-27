/**
 * 运行时可选项参数中的一个选项。
 */
export interface RuntimeParameterOption {
	/**
	 * 选项显示名称。
	 */
	label?: string;
	/**
	 * 选项显示名称的 i18n 消息键。
	 */
	labelKey?: string;
	/**
	 * 选项实际保存的值。
	 */
	value: string | number | boolean;
}

/**
 * 运行时参数类型：
 * - `string`：文本
 * - `number`：数字
 * - `boolean`：布尔开关
 * - `option`：单选枚举
 * - `file`：文件路径
 * - `color`：颜色
 * - `variable`：工程变量选择
 * - `variable-getter`：变量读取器
 * - `keycode`：按键编码
 * - `number[]`：数字数组
 * - `string[]`：字符串数组
 * - `option[]`：枚举数组
 * - `repeatable-group`：可重复参数组
 * - `param-list`：键值参数列表
 * - 其他字符串：由运行时适配器扩展的自定义类型
 */
export type RuntimeParameterType =
	| 'string'
	| 'number'
	| 'boolean'
	| 'option'
	| 'file'
	| 'color'
	| 'variable'
	| 'variable-getter'
	| 'keycode'
	| 'number[]'
	| 'string[]'
	| 'option[]'
	| 'repeatable-group'
	| 'param-list'
	| (string & {});

/**
 * 运行时指令、插件或脚本的参数 Schema。
 */
export interface RuntimeParameterSchema {
	/**
	 * 参数在参数对象中的键名。
	 */
	key: string;
	/**
	 * 参数值类型。
	 */
	type: RuntimeParameterType;
	/**
	 * 参数显示标题。
	 */
	title?: string;
	/**
	 * 参数显示标题的 i18n 消息键。
	 */
	titleKey?: string;
	/**
	 * 参数用途说明。
	 */
	description?: string;
	/**
	 * 参数用途说明的 i18n 消息键。
	 */
	descriptionKey?: string;
	/**
	 * 参数所在分组名称；未指定时不分组。
	 */
	group?: string | null;
	/**
	 * 参数在指令参数对象中的别名。
	 */
	alias?: string;
	/**
	 * 参数默认值。
	 */
	default?: unknown;
	/**
	 * 参数当前值或固定值。
	 */
	value?: unknown;
	/**
	 * `option` / `option[]` 类型参数的可选项。
	 */
	options?: RuntimeParameterOption[];
	/**
	 * `number` 类型参数允许的最小值。
	 */
	minimum?: number;
	/**
	 * `number` 类型参数允许的最大值。
	 */
	maximum?: number;
	/**
	 * `number` 类型参数的步进值。
	 */
	step?: number;
	/**
	 * `number` 类型参数保留的小数位数。
	 */
	decimals?: number;
	/**
	 * 字符串参数需要匹配的正则表达式。
	 */
	pattern?: string;
	/**
	 * 参数是否必填。
	 */
	required?: boolean;
	/**
	 * 字符串参数的最小长度。
	 */
	minLength?: number;
	/**
	 * 字符串参数的最大长度。
	 */
	maxLength?: number;
	/**
	 * 数组类参数中每一项的类型。
	 */
	itemType?: string;
	/**
	 * `repeatable-group` 类型参数内部的嵌套参数列表。
	 */
	repeatableGroup?: {
		/** 可重复组内的参数定义列表。 */
		parameters: RuntimeParameterSchema[];
	};
	/**
	 * 参数是否只读。
	 */
	readonly?: boolean;
	/**
	 * 参数是否在界面中隐藏。
	 */
	hidden?: boolean;
	/**
	 * 输入框占位提示文本。
	 */
	placeholder?: string;
	/**
	 * 参数标签文本。
	 */
	label?: string;
	/**
	 * 文件或资源类型过滤条件。
	 */
	filter?: string;
	/**
	 * 输入文本的前缀。
	 */
	prefix?: string;
	/**
	 * 输入文本的后缀。
	 */
	suffix?: string;
	/**
	 * 输入控件是否自动换行。
	 */
	wrap?: boolean;
	/**
	 * 其他由宿主或运行时适配器扩展的字段。
	 */
	[k: string]: unknown;
}

/**
 * 运行时插件依赖声明。
 */
export interface RuntimePluginDependency {
	/**
	 * 被依赖插件的 id。
	 */
	id: string;
	/**
	 * 被依赖插件需要满足的版本范围。
	 */
	version?: string;
}

/**
 * 运行时插件 Schema，描述一个在模板运行时加载的插件。
 */
export interface RuntimePluginSchema {
	/**
	 * 插件唯一标识。
	 */
	id: string;
	/**
	 * 插件名称的 i18n 消息键。
	 */
	i18nKey?: string;
	/**
	 * 插件显示名称。
	 */
	title?: string;
	/**
	 * 插件显示名称的 i18n 消息键。
	 */
	titleKey?: string;
	/**
	 * 插件用途说明。
	 */
	description?: string;
	/**
	 * 插件用途说明的 i18n 消息键。
	 */
	descriptionKey?: string;
	/**
	 * 插件作者。
	 */
	author?: string;
	/**
	 * 插件版本号。
	 */
	version?: string;
	/**
	 * 插件主页或仓库地址。
	 */
	link?: string;
	/**
	 * 插件是否已废弃；为字符串时表示废弃说明。
	 */
	deprecated?: string | boolean;
	/**
	 * 插件是否默认启用。
	 */
	enabled?: boolean;
	/**
	 * 前置依赖插件列表。
	 */
	requires?: RuntimePluginDependency[];
	/**
	 * 插件参数定义。
	 */
	parameters?: RuntimeParameterSchema[];
	/**
	 * 插件参数的默认值或当前值映射。
	 */
	values?: Record<string, unknown>;
	/**
	 * 插件运行时代码，可由运行时直接执行。
	 */
	code?: string;
	/**
	 * 插件在列表中的排序权重，数值越小越靠前。
	 */
	order?: number;
	/**
	 * 插件所属模板标识。
	 */
	template?: string;
	/**
	 * 插件运行时脚本的入口路径。
	 */
	script?: string;
	/**
	 * 随插件分发的附加文件路径列表。
	 */
	files?: string[];
	/**
	 * 其他由宿主扩展的字段。
	 */
	[k: string]: unknown;
}

/**
 * 运行时指令 Schema，描述一个可由事件或面板调用的模板指令。
 *
 * @example
 * ```ts
 * import type { RuntimeCommandSchema } from '@open-yami/plugin-sdk';
 *
 * const command = {
 *   id: 'my-plugin.spawn',
 *   title: 'Spawn Actor',
 *   parameters: [{ key: 'name', type: 'string', title: 'Name', required: true }],
 *   run: (args) => console.log(args?.name)
 * } satisfies RuntimeCommandSchema;
 * ```
 */
export interface RuntimeCommandSchema {
	/**
	 * 指令唯一标识。
	 */
	id: string;
	/**
	 * 指令名称的 i18n 消息键。
	 */
	i18nKey?: string;
	/**
	 * 指令显示名称。
	 */
	title?: string;
	/**
	 * 指令显示名称的 i18n 消息键。
	 */
	titleKey?: string;
	/**
	 * 指令用途说明。
	 */
	description?: string;
	/**
	 * 指令用途说明的 i18n 消息键。
	 */
	descriptionKey?: string;
	/**
	 * 提供该指令的插件 id。
	 */
	pluginId?: string;
	/**
	 * 指令所属指令组的 id。
	 */
	groupId?: string;
	/**
	 * 指令参数定义。
	 */
	parameters?: RuntimeParameterSchema[];
	/**
	 * 指令排序权重，数值越小越靠前。
	 */
	order?: number;
	/**
	 * 指令执行函数。
	 * @param args 执行时传入的参数对象
	 */
	run?: (args?: Record<string, unknown>) => unknown;
	/**
	 * 指令所属模板标识。
	 */
	template?: string;
	/**
	 * 指令别名或显示简称。
	 */
	alias?: string;
	/**
	 * 用于搜索和匹配的关键词，多个关键词以空白或分隔符连接。
	 */
	keywords?: string;
	/**
	 * 指令内联代码。
	 */
	code?: string;
	/**
	 * 指令脚本文件路径。
	 */
	script?: string;
	/**
	 * 指令是否启用。
	 */
	enabled?: boolean;
	/**
	 * 其他由宿主扩展的字段。
	 */
	[k: string]: unknown;
}

/**
 * 运行时指令组 Schema，用于将多个模板指令归为一组。
 */
export interface RuntimeCommandGroupSchema {
	/**
	 * 指令组唯一标识。
	 */
	id: string;
	/**
	 * 指令组名称的 i18n 消息键。
	 */
	i18nKey?: string;
	/**
	 * 指令组显示名称。
	 */
	title?: string;
	/**
	 * 指令组显示名称的 i18n 消息键。
	 */
	titleKey?: string;
	/**
	 * 指令组用途说明。
	 */
	description?: string;
	/**
	 * 指令组用途说明的 i18n 消息键。
	 */
	descriptionKey?: string;
	/**
	 * 指令组排序权重，数值越小越靠前。
	 */
	order?: number;
	/**
	 * 指令组所属模板标识。
	 */
	template?: string;
	/**
	 * 组内嵌套的指令列表。
	 */
	commands?: RuntimeCommandSchema[];
	/**
	 * 其他由宿主扩展的字段。
	 */
	[k: string]: unknown;
}

/**
 * 运行时脚本 Schema，描述可挂载到场景对象或界面元素的脚本。
 */
export interface RuntimeScriptSchema {
	/**
	 * 脚本唯一标识。
	 */
	id: string;
	/**
	 * 脚本名称的 i18n 消息键。
	 */
	i18nKey?: string;
	/**
	 * 脚本显示名称。
	 */
	title?: string;
	/**
	 * 脚本显示名称的 i18n 消息键。
	 */
	titleKey?: string;
	/**
	 * 脚本用途说明。
	 */
	description?: string;
	/**
	 * 脚本用途说明的 i18n 消息键。
	 */
	descriptionKey?: string;
	/**
	 * 脚本角色标识，例如场景对象脚本或界面元素脚本。
	 */
	role?: string;
	/**
	 * 脚本运行时入口路径。
	 */
	script?: string;
	/**
	 * 脚本内联代码。
	 */
	code?: string;
	/**
	 * 脚本所属模板标识。
	 */
	template?: string;
	/**
	 * 脚本排序权重，数值越小越靠前。
	 */
	order?: number;
	/**
	 * 脚本参数定义。
	 */
	parameters?: RuntimeParameterSchema[];
	/**
	 * 其他由宿主扩展的字段。
	 */
	[k: string]: unknown;
}

/**
 * 运行时系统 Schema，描述参与模板运行时的系统级扩展。
 */
export interface RuntimeSystemSchema {
	/**
	 * 运行时系统唯一标识。
	 */
	id: string;
	/**
	 * 系统名称的 i18n 消息键。
	 */
	i18nKey?: string;
	/**
	 * 系统显示名称。
	 */
	title?: string;
	/**
	 * 系统显示名称的 i18n 消息键。
	 */
	titleKey?: string;
	/**
	 * 系统用途说明。
	 */
	description?: string;
	/**
	 * 系统用途说明的 i18n 消息键。
	 */
	descriptionKey?: string;
	/**
	 * 系统排序权重，数值越小越靠前。
	 */
	order?: number;
	/**
	 * 系统所属模板标识。
	 */
	template?: string;
	/**
	 * 其他由宿主扩展的字段。
	 */
	[k: string]: unknown;
}
