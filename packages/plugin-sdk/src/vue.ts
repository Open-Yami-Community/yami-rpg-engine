/**
 * Vue 组件型视图、字段与检查器区块的辅助类型及定义函数。
 *
 * 该入口面向需要编写 Vue 单文件组件或异步组件加载函数的编辑器插件。
 *
 * @module vue
 */
import type { Component } from 'vue';
import type {
	InspectorField,
	InspectorSectionContribution,
	ViewContribution,
	ViewLocation
} from './index.js';

/**
 * 异步加载 Vue 组件的函数，返回组件本身或带有 `default` 导出的模块。
 */
export type VueComponentLoader = () => Promise<
	| Component
	| {
			/** 模块的默认导出组件。 */
			default: Component;
	  }
>;

/**
 * Vue 视图组件，可以是已加载的组件，也可以是按需加载函数。
 */
export type VueViewComponent = Component | VueComponentLoader;

/**
 * 使用 Vue 组件的视图贡献项；`component` 字段支持组件或异步加载函数。
 */
export interface VueViewContribution extends Omit<ViewContribution, 'component'> {
	/**
	 * 视图渲染组件或异步加载函数。
	 */
	component: VueViewComponent;
}

/**
 * 使用 Vue 组件的检查器字段贡献项。
 */
export interface VueInspectorFieldContribution extends Omit<InspectorField, 'component'> {
	/**
	 * 字段渲染组件或异步加载函数。
	 */
	component: VueViewComponent;
}

/**
 * 使用 Vue 组件的检查器区块贡献项。
 */
export interface VueInspectorSectionContribution extends Omit<
	InspectorSectionContribution,
	'component'
> {
	/**
	 * 区块渲染组件或异步加载函数。
	 */
	component: VueViewComponent;
}

/**
 * 定义 Vue 视图贡献项并提供类型检查。
 *
 * @example
 * ```ts
 * import { defineView } from '@open-yami/plugin-sdk/vue';
 *
 * export const panelView = defineView({
 *   id: 'my-plugin.panel',
 *   title: 'My Panel',
 *   location: 'rightSidebar',
 *   component: () => import('./Panel.vue')
 * });
 * ```
 * @param contribution 视图贡献项
 * @returns 原样返回的视图贡献项
 */
export function defineView(contribution: VueViewContribution): VueViewContribution {
	return contribution;
}

/**
 * 定义 Vue 检查器字段贡献项并提供类型检查。
 *
 * @example
 * ```ts
 * import { defineInspectorField } from '@open-yami/plugin-sdk/vue';
 *
 * export const colorField = defineInspectorField({
 *   type: 'my-plugin.color',
 *   title: 'Color',
 *   component: () => import('./ColorField.vue')
 * });
 * ```
 * @param contribution 检查器字段贡献项
 * @returns 原样返回的字段贡献项
 */
export function defineInspectorField(
	contribution: VueInspectorFieldContribution
): VueInspectorFieldContribution {
	return contribution;
}

/**
 * 定义 Vue 检查器区块贡献项并提供类型检查。
 *
 * @example
 * ```ts
 * import { defineInspectorSection } from '@open-yami/plugin-sdk/vue';
 *
 * export const actorSection = defineInspectorSection({
 *   id: 'my-plugin.actor-section',
 *   title: 'Actor Info',
 *   target: 'fileActor',
 *   component: () => import('./ActorSection.vue')
 * });
 * ```
 * @param contribution 检查器区块贡献项
 * @returns 原样返回的区块贡献项
 */
export function defineInspectorSection(
	contribution: VueInspectorSectionContribution
): VueInspectorSectionContribution {
	return contribution;
}

/**
 * 视图可停靠位置类型，转出以便 Vue 插件集中从 `@open-yami/plugin-sdk/vue` 导入。
 */
export type { ViewLocation };
