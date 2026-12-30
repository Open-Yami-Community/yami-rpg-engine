<template>
	<WindowFrame
		id="choice"
		:ref="controlRef('choice')"
		@confirm="onConfirm"
		@closed="onWindowClosed"
	>
		<template #title
			><TitleBar
				>{{ t('components.choice.title') }}
				<div class="close" /></TitleBar
		></template>

		<div class="grid-box">
			<div class="text">{{ t('components.choice-content.label') }}</div>
			<TextBox
				:label="t('components.choice-content.label')"
				id="choice-content"
				:ref="controlRef('choice-content')"
				v-tip="t('components.choice-content.tip')"
				v-focus
				v-model="form.content"
				menu="tag-local-var tag-global-var tag-localization"
			/>
		</div>
	</WindowFrame>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useChoicesSchema } from '@app/composables/useChoicesSchema';
import WindowFrame from '@app/components/common/WindowFrame.vue';
import TitleBar from '@app/components/common/TitleBar.vue';
import TextBox from '@app/components/common/TextBox.vue';
import { useControlRefs } from '@app/composables/control-refs';

/** 控件 id 联合：模板与脚本共用，拼错在 tsc / vue-tsc 就红。 */
type Id = 'choice' | 'choice-content';

const { controlRef } = useControlRefs<Id>();

const Choices = useChoicesSchema();

const { t } = useI18n();

const form = Choices.form;

const onConfirm = () => {
	Choices?.confirm?.();
};

const onWindowClosed = () => {
	Choices?.windowClosed?.(new Event('closed'));
};
</script>

<style lang="scss">
@use 'abstracts' as ym;

#choice {
	@include ym.dialog-window(400px, 98px);
}
</style>
