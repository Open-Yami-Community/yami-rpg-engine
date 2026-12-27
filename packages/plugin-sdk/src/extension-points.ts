import type {
	CommandContribution,
	IdentifiedContribution,
	IconContribution,
	InspectorField,
	InspectorSectionContribution,
	MenuContribution,
	OverlayContribution,
	SettingsContribution,
	SettingsSectionContribution,
	StatusBarContribution,
	ThemeContribution,
	ViewContribution
} from './contributions.js';
import type {
	RuntimeCommandGroupSchema,
	RuntimeCommandSchema,
	RuntimePluginSchema,
	RuntimeScriptSchema,
	RuntimeSystemSchema
} from './runtime.js';

/**
 * 扩展点与贡献契约的映射表。键为扩展点 id，值为该扩展点接受的贡献类型。
 */
export interface ExtensionPointMap {
	/**
	 * 可执行命令：供命令面板、扩展窗口与菜单共享，支持快捷键和懒激活。
	 */
	commands: CommandContribution;
	/**
	 * 编辑器视图：可嵌入扩展窗口，或在布局系统中停靠为工作区页签。
	 */
	views: ViewContribution;
	/**
	 * 全局浮层：由插件在 `activate` 中注册，随插件启停挂载与卸载。
	 */
	overlays: OverlayContribution;
	/**
	 * 菜单项：注入菜单栏的指定 slot，支持子菜单、分隔符和命令目标。
	 */
	menus: MenuContribution;
	/**
	 * 状态栏项：显示文本或图标，并可点击执行命令。
	 */
	statusBar: StatusBarContribution;
	/**
	 * 图标资源：glyph 字符或内联 SVG，可在状态栏、视图与 UI 中按 id 引用。
	 */
	icons: IconContribution;
	/**
	 * 检查器字段：注册自定义字段渲染器，供设置项的 custom 字段引用。
	 */
	'inspector.fields': InspectorField;
	/**
	 * 检查器区块：按 target 向检查器面板注入插件区块，未指定 target 时全局显示。
	 */
	'inspector.sections': InspectorSectionContribution;
	/**
	 * 插件设置：JSON Schema 风格的设置项，按插件持久化并广播变更事件。
	 */
	settings: SettingsContribution;
	/**
	 * 设置分区：向主设置窗口注入自定义分区及其字段与组件。
	 */
	'settings.sections': SettingsSectionContribution;
	/**
	 * 主题：深色或浅色主题及 CSS 变量 token，可从视图菜单切换并持久化。
	 */
	themes: ThemeContribution;
	/**
	 * 数据类型：扩展数据模型类型的注册契约。
	 */
	'data.types': IdentifiedContribution;
	/**
	 * 文件编辑器：为指定文件类型注册自定义编辑器。
	 */
	'file.editors': IdentifiedContribution;
	/**
	 * 画布工具：向场景画布注册工具按钮与交互。
	 */
	'canvas.tools': IdentifiedContribution;
	/**
	 * 画布叠加层：向场景画布注册叠加渲染与交互层。
	 */
	'canvas.overlays': IdentifiedContribution;
	/**
	 * 导入器：注册资源导入器。
	 */
	importers: IdentifiedContribution;
	/**
	 * 导出器：注册资源或工程导出器。
	 */
	exporters: IdentifiedContribution;
	/**
	 * 校验器：注册数据或资源校验规则。
	 */
	validators: IdentifiedContribution;
	/**
	 * 工程模板：注册新建工程时可选的模板。
	 */
	'project.templates': IdentifiedContribution;
	/**
	 * 模板指令：可在扩展窗口运行时页、命令面板与事件编辑器中调用。
	 */
	'runtime.commands': RuntimeCommandSchema;
	/**
	 * 模板指令组：组织多个模板指令，支持嵌套指令或通过 `groupId` 归组。
	 */
	'runtime.commandGroups': RuntimeCommandGroupSchema;
	/**
	 * 运行时插件：随模板工程加载的运行时插件定义。
	 */
	'runtime.plugins': RuntimePluginSchema;
	/**
	 * 模板脚本：供场景对象或界面元素挂载的运行时脚本定义。
	 */
	'runtime.scripts': RuntimeScriptSchema;
	/**
	 * 运行时系统：参与模板运行时初始化的系统级扩展。
	 */
	'runtime.systems': RuntimeSystemSchema;
}

/**
 * 所有可用扩展点的 id 联合类型。
 */
export type ExtensionPointId = keyof ExtensionPointMap;

/**
 * 取得指定扩展点所要求的贡献类型。
 * @template K 扩展点 id
 */
export type ContributionOf<K extends ExtensionPointId> = ExtensionPointMap[K];

/**
 * 当前 SDK 注册的全部扩展点 id 列表，顺序与 `ExtensionPointMap` 声明顺序一致。
 */
export const EXTENSION_POINTS: readonly ExtensionPointId[] = [
	'commands',
	'views',
	'overlays',
	'menus',
	'statusBar',
	'icons',
	'inspector.fields',
	'inspector.sections',
	'settings',
	'settings.sections',
	'themes',
	'data.types',
	'file.editors',
	'canvas.tools',
	'canvas.overlays',
	'importers',
	'exporters',
	'validators',
	'project.templates',
	'runtime.commands',
	'runtime.commandGroups',
	'runtime.plugins',
	'runtime.scripts',
	'runtime.systems'
];

/**
 * 允许贡献项省略 `id` 的扩展点；这些扩展点通常依靠 slot 或顺序定位贡献项。
 */
export const OPTIONAL_ID_POINTS: readonly ExtensionPointId[] = ['menus', 'statusBar'];

/**
 * 插件 manifest `contributes` 字段的类型：按扩展点 id 分组的贡献项数组。
 */
export type PluginContributions = {
	[K in ExtensionPointId]?: ContributionOf<K>[];
};
