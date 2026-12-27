/**
 * 当前打开工程的摘要信息。
 */
export interface ProjectSummary {
	/**
	 * 当前是否有工程处于打开状态。
	 */
	open: boolean;
	/**
	 * 工程名称。
	 */
	name: string;
	/**
	 * 工程根目录的绝对路径。
	 */
	path: string;
	/**
	 * 工程使用的模板标识。
	 */
	template?: string;
}

/**
 * 编辑器、核心与插件 API 的版本信息。
 */
export interface CoreInfo {
	/**
	 * 编辑器版本号。
	 */
	editor: string;
	/**
	 * 引擎核心版本号。
	 */
	core: string;
	/**
	 * 插件 API 版本号。
	 */
	pluginApi: string;
}

/**
 * 编辑器核心向插件暴露的只读门面。
 */
export interface CoreFacade {
	/**
	 * 当前运行的版本信息。
	 */
	readonly info: CoreInfo;
	/**
	 * 当前工程信息访问接口。
	 */
	readonly project: {
		/**
		 * 获取当前工程摘要；没有打开工程时返回 `null`。
		 */
		summary(): ProjectSummary | null;
	};
	/**
	 * 其他由宿主注入的扩展字段，具体内容取决于编辑器版本。
	 */
	readonly [key: string]: unknown;
}
