/**
 * 支持通过 i18n 消息键本地化的贡献项公共字段。
 */
export interface LocalizableContribution {
	/**
	 * 贡献项的国际化消息键；通常用于引用插件内置的本地化资源。
	 */
	i18nKey?: string;
	/**
	 * 展示标题的消息键；未提供时回退到 `title`。
	 */
	titleKey?: string;
	/**
	 * 展示描述的消息键；未提供时回退到 `description`。
	 */
	descriptionKey?: string;
	/**
	 * 控件标签的消息键；未提供时回退到 `label` 或 `title`。
	 */
	labelKey?: string;
}

/**
 * 命令贡献项，可在命令面板、扩展窗口或菜单中触发。
 *
 * @example
 * ```ts
 * import type { CommandContribution } from '@open-yami/plugin-sdk';
 *
 * const command = {
 *   id: 'my-plugin.hello',
 *   title: 'Say Hello',
 *   category: 'My Plugin',
 *   keybindings: ['Mod+Shift+H'],
 *   run: () => console.log('hello')
 * } satisfies CommandContribution;
 * ```
 */
export interface CommandContribution extends LocalizableContribution {
	/**
	 * 命令唯一标识，例如 `my-plugin.openPanel`。
	 */
	id: string;
	/**
	 * 命令在界面中显示的名称。
	 */
	title?: string;
	/**
	 * 命令所属分类，用于命令面板分组。
	 */
	category?: string;
	/**
	 * 命令用途说明。
	 */
	description?: string;
	/**
	 * 用于命令面板搜索的关键词列表。
	 */
	keywords?: string[];
	/**
	 * 命令图标，可为 `icons` 扩展点中的图标 id 或内置图标名。
	 */
	icon?: string;
	/**
	 * 快捷键绑定列表，例如 `Mod+Shift+A`。
	 */
	keybindings?: string[];
	/**
	 * 命令执行函数；在插件激活后调用。
	 * @param args 调用命令时传入的可选参数
	 */
	run?: (args?: unknown) => unknown;
	/**
	 * 其他扩展字段，由宿主或插件自行约定。
	 */
	[key: string]: unknown;
}

/**
 * 视图可停靠的位置：
 * - `panel`：通用面板
 * - `leftSidebar`：左侧栏
 * - `rightSidebar`：右侧栏
 * - `bottomPanel`：底部面板
 * - `toolWindow`：工具窗口
 * - `mainArea`：主工作区
 * - 其他字符串可作为宿主自定义停靠位置
 */
export type ViewLocation =
	| 'panel'
	| 'leftSidebar'
	| 'rightSidebar'
	| 'bottomPanel'
	| 'toolWindow'
	| 'mainArea'
	| (string & {});

/**
 * 视图贡献项，可为扩展窗口或布局系统提供面板。
 */
export interface ViewContribution extends LocalizableContribution {
	/**
	 * 视图唯一标识。
	 */
	id: string;
	/**
	 * 视图标题。
	 */
	title?: string;
	/**
	 * 视图用途说明。
	 */
	description?: string;
	/**
	 * 视图停靠位置；未指定时使用默认位置。
	 */
	location?: ViewLocation;
	/**
	 * 视图图标，可为图标 id 或内置图标名。
	 */
	icon?: string;
	/**
	 * 同一区域内的排序权重，数值越小越靠前。
	 */
	order?: number;
	/**
	 * 控制视图是否可见或可用的条件表达式。
	 */
	when?: string;
	/**
	 * 视图组件；声明式 manifest 中通常留空，运行时通过 `vue` 入口的 `defineView` 注册。
	 */
	component?: unknown;
	/**
	 * 其他扩展字段，由宿主或插件自行约定。
	 */
	[key: string]: unknown;
}

/**
 * 全局浮层贡献项，随插件激活挂载为覆盖整个编辑器窗口的组件。
 */
export interface OverlayContribution extends LocalizableContribution {
	/**
	 * 浮层唯一标识。
	 */
	id: string;
	/**
	 * 重叠浮层之间的排序权重，数值越小越靠前。
	 */
	order?: number;
	/**
	 * 浮层组件；通常在插件激活时通过运行时注册提供。
	 */
	component?: unknown;
	/**
	 * 其他扩展字段，由宿主或插件自行约定。
	 */
	[key: string]: unknown;
}

/**
 * 菜单贡献项，用于向菜单栏的指定 slot 注入菜单结构。
 */
export interface MenuContribution extends LocalizableContribution {
	/**
	 * 菜单项唯一标识。
	 */
	id?: string;
	/**
	 * 目标菜单 slot，决定菜单项挂载到哪个菜单。
	 */
	slot?: string;
	/**
	 * 点击后执行的命令 id。
	 */
	command?: string;
	/**
	 * 菜单项显示文本。
	 */
	title?: string;
	/**
	 * 菜单项图标。
	 */
	icon?: string;
	/**
	 * 菜单项排序权重，数值越小越靠前。
	 */
	order?: number;
	/**
	 * 菜单项显示或启用条件。
	 */
	when?: string;
	/**
	 * 是否渲染为分隔线。
	 */
	separator?: boolean;
	/**
	 * 子菜单项列表。
	 */
	submenu?: MenuContribution[];
	/**
	 * 其他扩展字段，由宿主或插件自行约定。
	 */
	[key: string]: unknown;
}

/**
 * 底部状态栏贡献项。
 */
export interface StatusBarContribution extends LocalizableContribution {
	/**
	 * 状态栏项唯一标识。
	 */
	id?: string;
	/**
	 * 状态栏项所在区域：左侧或右侧。
	 */
	position?: 'left' | 'right';
	/**
	 * 状态栏显示的文本。
	 */
	text?: string;
	/**
	 * 状态栏图标。
	 */
	icon?: string;
	/**
	 * 鼠标悬停提示文本。
	 */
	tooltip?: string;
	/**
	 * 状态栏文本的 i18n 消息键。
	 */
	textKey?: string;
	/**
	 * 悬停提示的 i18n 消息键。
	 */
	tooltipKey?: string;
	/**
	 * 点击状态栏项时执行的命令 id。
	 */
	command?: string;
	/**
	 * 状态栏项排序权重，数值越小越靠前。
	 */
	order?: number;
	/**
	 * 自定义状态栏组件。
	 */
	component?: unknown;
	/**
	 * 其他扩展字段，由宿主或插件自行约定。
	 */
	[key: string]: unknown;
}

/**
 * 图标贡献项，可在状态栏、视图或自定义界面中按 `id` 引用。
 */
export interface IconContribution extends LocalizableContribution {
	/**
	 * 图标唯一标识。
	 */
	id: string;
	/**
	 * 图标显示名称。
	 */
	title?: string;
	/**
	 * 单字符或图标字体字形。
	 */
	glyph?: string;
	/**
	 * 内联 SVG 标记文本。
	 */
	svg?: string;
	/**
	 * 其他扩展字段，由宿主或插件自行约定。
	 */
	[key: string]: unknown;
}

/**
 * 检查器自定义字段渲染器。
 */
export interface InspectorField extends LocalizableContribution {
	/**
	 * 字段类型标识，供设置项的 `custom` 字段通过 `fieldType` 引用。
	 */
	type: string;
	/**
	 * 字段唯一标识；未提供时以 `type` 作为标识。
	 */
	id?: string;
	/**
	 * 字段显示名称。
	 */
	title?: string;
	/**
	 * 字段用途说明。
	 */
	description?: string;
	/**
	 * 自定义渲染组件。
	 */
	component?: unknown;
	/**
	 * 字段排序权重，数值越大越靠前。
	 */
	priority?: number;
	/**
	 * 其他扩展字段，由宿主或插件自行约定。
	 */
	[key: string]: unknown;
}

/**
 * 检查器区块贡献项，可向指定目标注入额外面板。
 */
export interface InspectorSectionContribution extends LocalizableContribution {
	/**
	 * 区块唯一标识。
	 */
	id: string;
	/**
	 * 区块显示标题。
	 */
	title?: string;
	/**
	 * 区块作用目标，例如 `fileActor`；未指定时作为全局区块展示。
	 */
	target?: string;
	/**
	 * 区块自定义组件。
	 */
	component?: unknown;
	/**
	 * 区块排序权重，数值越小越靠前。
	 */
	order?: number;
	/**
	 * 其他扩展字段，由宿主或插件自行约定。
	 */
	[key: string]: unknown;
}

/**
 * 设置字段支持的取值类型。
 */
export type SettingsValueType = 'string' | 'number' | 'boolean' | 'select' | 'custom';

/**
 * 下拉设置项的可选值。
 */
export interface SettingsOption {
	/**
	 * 选项在界面中显示的名称。
	 */
	label: string;
	/**
	 * 选项实际保存的值。
	 */
	value: string | number | boolean;
}

/**
 * 单个设置字段的 Schema。
 */
export interface SettingsPropertySchema {
	/**
	 * 字段值类型。
	 */
	type: SettingsValueType;
	/**
	 * 当 `type` 为 `custom` 时，指定使用 `inspector.fields` 中的哪个字段渲染器。
	 */
	fieldType?: string;
	/**
	 * 字段显示标题。
	 */
	title?: string;
	/**
	 * 字段用途说明。
	 */
	description?: string;
	/**
	 * 字段默认值。
	 */
	default?: unknown;
	/**
	 * `select` 类型字段的可选值列表。
	 */
	options?: SettingsOption[];
	/**
	 * `number` 类型字段允许的最小值。
	 */
	minimum?: number;
	/**
	 * `number` 类型字段允许的最大值。
	 */
	maximum?: number;
	/**
	 * `number` 类型字段的步进值。
	 */
	step?: number;
	/**
	 * 文本输入框的占位提示。
	 */
	placeholder?: string;
}

/**
 * 设置项 Schema，按属性名描述一组可配置字段。
 */
export interface SettingsSchema {
	/**
	 * Schema 类型，当前固定为对象结构。
	 */
	type?: 'object';
	/**
	 * 设置字段映射：属性名 → 字段 Schema。
	 */
	properties: Record<string, SettingsPropertySchema>;
	/**
	 * 必填属性名列表。
	 */
	required?: string[];
}

/**
 * 插件设置贡献项，由扩展窗口设置页渲染并持久化。
 *
 * @example
 * ```ts
 * import type { SettingsContribution } from '@open-yami/plugin-sdk';
 *
 * const settings = {
 *   id: 'my-plugin.settings',
 *   title: 'My Plugin',
 *   schema: {
 *     properties: {
 *       apiKey: { type: 'string', title: 'API Key', default: '' },
 *       mode: {
 *         type: 'select',
 *         title: 'Mode',
 *         default: 'auto',
 *         options: [
 *           { label: 'Auto', value: 'auto' },
 *           { label: 'Manual', value: 'manual' }
 *         ]
 *       }
 *     }
 *   }
 * } satisfies SettingsContribution;
 * ```
 */
export interface SettingsContribution extends LocalizableContribution {
	/**
	 * 设置项唯一标识。
	 */
	id: string;
	/**
	 * 设置项显示标题。
	 */
	title?: string;
	/**
	 * 设置项用途说明。
	 */
	description?: string;
	/**
	 * 设置的生效范围：应用级、用户配置级或当前工程级。
	 */
	scope?: 'application' | 'profile' | 'project';
	/**
	 * 设置字段 Schema。
	 */
	schema: SettingsSchema;
	/**
	 * 其他扩展字段，由宿主或插件自行约定。
	 */
	[key: string]: unknown;
}

/**
 * 主设置窗口的自定义设置分区贡献项。
 */
export interface SettingsSectionContribution extends LocalizableContribution {
	/**
	 * 分区唯一标识。
	 */
	id: string;
	/**
	 * 分区显示标题。
	 */
	title?: string;
	/**
	 * 分区所属的设置分组。
	 */
	group?: string;
	/**
	 * 分区排序权重，数值越小越靠前。
	 */
	order?: number;
	/**
	 * 与核心设置窗口相同的字段选项列表；字段值持久化到编辑器配置。
	 */
	options?: Array<Record<string, unknown>>;
	/**
	 * 渲染在字段下方的自定义组件；适合放置操作按钮或状态区域。
	 */
	component?: unknown;
	/**
	 * 其他扩展字段，由宿主或插件自行约定。
	 */
	[key: string]: unknown;
}

/**
 * 主题贡献项，定义一套可切换的界面配色。
 */
export interface ThemeContribution extends LocalizableContribution {
	/**
	 * 主题唯一标识。
	 */
	id: string;
	/**
	 * 主题显示名称。
	 */
	title?: string;
	/**
	 * 主题明暗类型。
	 */
	kind?: 'dark' | 'light';
	/**
	 * CSS 变量 token 映射：变量名 → 颜色值。
	 */
	tokens: Record<string, string>;
	/**
	 * 其他扩展字段，由宿主或插件自行约定。
	 */
	[key: string]: unknown;
}

/**
 * 带唯一标识的通用贡献项，供多个扩展点复用最小契约。
 */
export interface IdentifiedContribution extends LocalizableContribution {
	/**
	 * 贡献项唯一标识。
	 */
	id: string;
	/**
	 * 贡献项显示名称。
	 */
	title?: string;
	/**
	 * 贡献项用途说明。
	 */
	description?: string;
	/**
	 * 其他扩展字段，由宿主或插件自行约定。
	 */
	[key: string]: unknown;
}
