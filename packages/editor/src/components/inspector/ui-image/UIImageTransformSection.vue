<template>
	<DetailBox id="uiElement-transform-group" :ref="bind('uiElement-transform-group')" open>
		<DetailSummary>{{
			t('components.uiElement-transform-grid.label') || 'Transform'
		}}</DetailSummary>
		<div class="detail-grid" id="uiElement-transform-grid">
			<div class="text">
				{{ t('components.uiElement-transform-align-box.label') || 'Align' }}
			</div>
			<div class="flex-box" id="uiElement-transform-align-box">
				<button
					id="uiElement-transform-align-left"
					v-tip="t('components.uiElement-transform-align-left.tip')"
					class="uiElement-transform-align"
					@click="onAlignClick"
					value="left"
				>
					<div class="text">&#xf036;</div>
				</button>
				<button
					id="uiElement-transform-align-center"
					v-tip="t('components.uiElement-transform-align-center.tip')"
					class="uiElement-transform-align"
					@click="onAlignClick"
					value="center"
				>
					<div class="text">&#xf037;</div>
				</button>
				<button
					id="uiElement-transform-align-right"
					v-tip="t('components.uiElement-transform-align-right.tip')"
					class="uiElement-transform-align"
					@click="onAlignClick"
					value="right"
				>
					<div class="text">&#xf038;</div>
				</button>
				<button
					id="uiElement-transform-align-top"
					v-tip="t('components.uiElement-transform-align-top.tip')"
					class="uiElement-transform-align rotated"
					@click="onAlignClick"
					value="top"
				>
					<div class="text">&#xf036;</div>
				</button>
				<button
					id="uiElement-transform-align-middle"
					v-tip="t('components.uiElement-transform-align-middle.tip')"
					class="uiElement-transform-align rotated"
					@click="onAlignClick"
					value="middle"
				>
					<div class="text">&#xf037;</div>
				</button>
				<button
					id="uiElement-transform-align-bottom"
					v-tip="t('components.uiElement-transform-align-bottom.tip')"
					class="uiElement-transform-align rotated"
					@click="onAlignClick"
					value="bottom"
				>
					<div class="text">&#xf038;</div>
				</button>
			</div>
			<div class="text">
				{{ t('components.uiElement-transform-anchor-box.label') || 'Anchor' }}
			</div>
			<div id="uiElement-transform-anchor-box" class="box uiElement-grid-box with-2-columns">
				<NumberBox
					id="uiElement-transform-anchorX"
					@focus="onInputFocus('uiElement-transform-anchorX', $event)"
					@blur="onInputBlur('uiElement-transform-anchorX', $event)"
					v-tip="t('components.uiElement-transform-anchorX.tip')"
					:ref="bind('uiElement-transform-anchorX')"
					v-model="form.anchorX"
					min="-100"
					max="100"
					step="0.1"
					decimals="4"
					@input="onParamInput"
				></NumberBox>
				<NumberBox
					id="uiElement-transform-anchorY"
					@focus="onInputFocus('uiElement-transform-anchorY', $event)"
					@blur="onInputBlur('uiElement-transform-anchorY', $event)"
					v-tip="t('components.uiElement-transform-anchorY.tip')"
					:ref="bind('uiElement-transform-anchorY')"
					v-model="form.anchorY"
					min="-100"
					max="100"
					step="0.1"
					decimals="4"
					@input="onParamInput"
				></NumberBox>
			</div>
			<div class="text">{{ t('components.uiElement-transform-x-box.label') || 'X' }}</div>
			<div id="uiElement-transform-x-box" class="box uiElement-grid-box with-2-columns">
				<NumberBox
					id="uiElement-transform-x"
					@focus="onInputFocus('uiElement-transform-x', $event)"
					@blur="onInputBlur('uiElement-transform-x', $event)"
					v-tip="t('components.uiElement-transform-x.tip')"
					:ref="bind('uiElement-transform-x')"
					v-model="form.x"
					min="-10000"
					max="10000"
					decimals="4"
					unit="px"
					@input="onParamInput"
				></NumberBox>
				<NumberBox
					id="uiElement-transform-x2"
					@focus="onInputFocus('uiElement-transform-x2', $event)"
					@blur="onInputBlur('uiElement-transform-x2', $event)"
					v-tip="t('components.uiElement-transform-x2.tip')"
					:ref="bind('uiElement-transform-x2')"
					v-model="form.x2"
					min="-100"
					max="100"
					step="0.1"
					decimals="4"
					unit="r"
					@input="onParamInput"
				></NumberBox>
			</div>
			<div class="text">{{ t('components.uiElement-transform-y-box.label') || 'Y' }}</div>
			<div id="uiElement-transform-y-box" class="box uiElement-grid-box with-2-columns">
				<NumberBox
					id="uiElement-transform-y"
					@focus="onInputFocus('uiElement-transform-y', $event)"
					@blur="onInputBlur('uiElement-transform-y', $event)"
					v-tip="t('components.uiElement-transform-y.tip')"
					:ref="bind('uiElement-transform-y')"
					v-model="form.y"
					min="-10000"
					max="10000"
					decimals="4"
					unit="px"
					@input="onParamInput"
				></NumberBox>
				<NumberBox
					id="uiElement-transform-y2"
					@focus="onInputFocus('uiElement-transform-y2', $event)"
					@blur="onInputBlur('uiElement-transform-y2', $event)"
					v-tip="t('components.uiElement-transform-y2.tip')"
					:ref="bind('uiElement-transform-y2')"
					v-model="form.y2"
					min="-100"
					max="100"
					step="0.1"
					decimals="4"
					unit="r"
					@input="onParamInput"
				></NumberBox>
			</div>
			<div class="text">
				{{ t('components.uiElement-transform-width-box.label') || 'Width' }}
			</div>
			<div id="uiElement-transform-width-box" class="box uiElement-grid-box with-2-columns">
				<NumberBox
					id="uiElement-transform-width"
					@focus="onInputFocus('uiElement-transform-width', $event)"
					@blur="onInputBlur('uiElement-transform-width', $event)"
					:ref="bind('uiElement-transform-width')"
					v-tip="t('components.uiElement-transform-width.tip')"
					v-model="form.width"
					min="-10000"
					max="10000"
					decimals="4"
					unit="px"
					@input="onParamInput"
				></NumberBox>
				<NumberBox
					id="uiElement-transform-width2"
					@focus="onInputFocus('uiElement-transform-width2', $event)"
					@blur="onInputBlur('uiElement-transform-width2', $event)"
					:ref="bind('uiElement-transform-width2')"
					v-tip="t('components.uiElement-transform-width2.tip')"
					v-model="form.width2"
					min="-100"
					max="100"
					step="0.1"
					decimals="4"
					unit="r"
					@input="onParamInput"
				></NumberBox>
			</div>
			<div class="text">
				{{ t('components.uiElement-transform-height-box.label') || 'Height' }}
			</div>
			<div id="uiElement-transform-height-box" class="box uiElement-grid-box with-2-columns">
				<NumberBox
					id="uiElement-transform-height"
					@focus="onInputFocus('uiElement-transform-height', $event)"
					@blur="onInputBlur('uiElement-transform-height', $event)"
					:ref="bind('uiElement-transform-height')"
					v-tip="t('components.uiElement-transform-height.tip')"
					v-model="form.height"
					min="-10000"
					max="10000"
					decimals="4"
					unit="px"
					@input="onParamInput"
				></NumberBox>
				<NumberBox
					id="uiElement-transform-height2"
					@focus="onInputFocus('uiElement-transform-height2', $event)"
					@blur="onInputBlur('uiElement-transform-height2', $event)"
					:ref="bind('uiElement-transform-height2')"
					v-tip="t('components.uiElement-transform-height2.tip')"
					v-model="form.height2"
					min="-100"
					max="100"
					step="0.1"
					decimals="4"
					unit="r"
					@input="onParamInput"
				></NumberBox>
			</div>
			<div class="text">
				{{ t('components.uiElement-transform-rotation-box.label') || 'Rotation' }}
			</div>
			<div
				id="uiElement-transform-rotation-box"
				class="box uiElement-grid-box with-2-columns"
			>
				<NumberBox
					id="uiElement-transform-rotation"
					@focus="onInputFocus('uiElement-transform-rotation', $event)"
					@blur="onInputBlur('uiElement-transform-rotation', $event)"
					:ref="bind('uiElement-transform-rotation')"
					v-tip="t('components.uiElement-transform-rotation.tip')"
					v-model="form.rotation"
					min="-36000"
					max="36000"
					decimals="4"
					unit="deg"
					@input="onParamInput"
				></NumberBox>
			</div>
			<div class="text">
				{{ t('components.uiElement-transform-scale-box.label') || 'Scale' }}
			</div>
			<div id="uiElement-transform-scale-box" class="box uiElement-grid-box with-2-columns">
				<NumberBox
					id="uiElement-transform-scaleX"
					@focus="onInputFocus('uiElement-transform-scaleX', $event)"
					@blur="onInputBlur('uiElement-transform-scaleX', $event)"
					:ref="bind('uiElement-transform-scaleX')"
					v-tip="t('components.uiElement-transform-scaleX.tip')"
					v-model="form.scaleX"
					min="-100"
					max="100"
					step="0.1"
					decimals="4"
					@input="onParamInput"
				></NumberBox>
				<NumberBox
					id="uiElement-transform-scaleY"
					@focus="onInputFocus('uiElement-transform-scaleY', $event)"
					@blur="onInputBlur('uiElement-transform-scaleY', $event)"
					:ref="bind('uiElement-transform-scaleY')"
					v-tip="t('components.uiElement-transform-scaleY.tip')"
					v-model="form.scaleY"
					min="-100"
					max="100"
					step="0.1"
					decimals="4"
					@input="onParamInput"
				></NumberBox>
			</div>
			<div class="text">
				{{ t('components.uiElement-transform-skew-box.label') || 'Skew' }}
			</div>
			<div id="uiElement-transform-skew-box" class="box uiElement-grid-box with-2-columns">
				<NumberBox
					id="uiElement-transform-skewX"
					@focus="onInputFocus('uiElement-transform-skewX', $event)"
					@blur="onInputBlur('uiElement-transform-skewX', $event)"
					:ref="bind('uiElement-transform-skewX')"
					v-tip="t('components.uiElement-transform-skewX.tip')"
					v-model="form.skewX"
					min="-100"
					max="100"
					step="0.1"
					decimals="4"
					@input="onParamInput"
				></NumberBox>
				<NumberBox
					id="uiElement-transform-skewY"
					@focus="onInputFocus('uiElement-transform-skewY', $event)"
					@blur="onInputBlur('uiElement-transform-skewY', $event)"
					:ref="bind('uiElement-transform-skewY')"
					v-tip="t('components.uiElement-transform-skewY.tip')"
					v-model="form.skewY"
					min="-100"
					max="100"
					step="0.1"
					decimals="4"
					@input="onParamInput"
				></NumberBox>
			</div>
			<div class="text">
				{{ t('components.uiElement-transform-opacity-box.label') || 'Opacity' }}
			</div>
			<div id="uiElement-transform-opacity-box" class="box uiElement-grid-box with-2-columns">
				<NumberBox
					id="uiElement-transform-opacity"
					@focus="onInputFocus('uiElement-transform-opacity', $event)"
					@blur="onInputBlur('uiElement-transform-opacity', $event)"
					:ref="bind('uiElement-transform-opacity')"
					v-tip="t('components.uiElement-transform-opacity.tip')"
					v-model="form.opacity"
					min="0"
					max="1"
					step="0.05"
					decimals="4"
					@input="onParamInput"
				></NumberBox>
			</div>
		</div>
	</DetailBox>
</template>

<script setup lang="ts">
import { inject } from 'vue';
import {
	UI_ELEMENT_CONTROLS_KEY,
	createControlBinder,
	type UiElementControlTable
} from '@app/composables/ui-element-page-controls';
import { useI18n } from 'vue-i18n';
import DetailBox from '@app/components/common/DetailBox.vue';
import DetailSummary from '@app/components/common/DetailSummary.vue';
import NumberBox from '@app/components/common/NumberBox.vue';
import { uiImageContextKey } from './context.ts';
import { Inspector } from '@app/inspector/inspector.ts';
import { UIOwner } from '@app/inspector/ui-owner.ts';
import { elementOf } from '@app/utils/element-utils';

/** section 往页面那张表里填自己那一半。 */
const controls = inject<UiElementControlTable>(UI_ELEMENT_CONTROLS_KEY, {});
const bind = createControlBinder(controls);

const { t } = useI18n();
const { form, onParamInput } = inject(uiImageContextKey)!;
const onAlignClick = (event: Event) => {
	const button = event.currentTarget as HTMLElement;
	Inspector.uiElement?.alignmentClick?.call(button, event);
};
const onInputFocus = (id: string, event: FocusEvent) => {
	const control = controls[id];
	if (!control) return;
	const el = elementOf(control);
	Inspector.inputFocus?.call(el as never, event);
};
const onInputBlur = (id: string, event: FocusEvent) => {
	const control = controls[id];
	if (!control || !Inspector.uiElement) return;
	const el = elementOf(control);
	const blur = Inspector.inputBlur?.(Inspector.uiElement, UIOwner);
	blur?.call(el as never, event);
};
</script>
