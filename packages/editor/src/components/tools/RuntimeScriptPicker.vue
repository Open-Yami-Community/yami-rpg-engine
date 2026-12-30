<template>
	<WindowFrame id="runtime-script-picker" no-buttons @closed="closeRuntimeScriptPicker">
		<template #title>
			<TitleBar>
				{{ t('components.extensions.runtime-script-picker-title') }}
				<div class="close" />
			</TitleBar>
		</template>

		<div class="runtime-script-picker-list">
			<div v-for="item in state.items" :key="item.id" class="runtime-script-picker-item">
				<div class="runtime-script-picker-head">
					<span class="runtime-script-picker-title">{{ item.title }}</span>
					<span v-if="item.roleLabel" class="runtime-script-picker-role">
						{{ item.roleLabel }}
					</span>
				</div>
				<div v-if="item.description" class="runtime-script-picker-desc">
					{{ item.description }}
				</div>
				<div class="runtime-script-picker-extension">{{ item.extensionMeta }}</div>
				<div class="runtime-script-picker-actions">
					<button
						type="button"
						class="runtime-script-picker-select"
						@click="selectRuntimeScript(item.id)"
					>
						{{ t('components.extensions.runtime-script-picker-select') }}
					</button>
				</div>
			</div>
		</div>

		<button
			type="button"
			class="runtime-script-picker-project"
			@click="chooseRuntimeProjectScriptFile()"
		>
			{{ t('components.extensions.runtime-script-picker-project-file') }}
		</button>
	</WindowFrame>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import WindowFrame from '@app/components/common/WindowFrame.vue';
import TitleBar from '@app/components/common/TitleBar.vue';
import { useRuntimeScriptPicker } from '@app/composables/useRuntimeScriptPicker';

const { t } = useI18n();
const { state, selectRuntimeScript, chooseRuntimeProjectScriptFile, closeRuntimeScriptPicker } =
	useRuntimeScriptPicker();
</script>

<style lang="scss">
@use 'abstracts' as ym;

#runtime-script-picker {
	@include ym.dialog-window(480px, 420px);

	.runtime-script-picker-list {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 10px 10px 44px;
		overflow-y: auto;
		box-sizing: border-box;
	}

	.runtime-script-picker-item {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 8px;
		border: var(--input-border);
		border-radius: 2px;
		flex: 0 0 auto;
	}

	.runtime-script-picker-head {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px;
	}

	.runtime-script-picker-title {
		font-weight: 600;
	}

	.runtime-script-picker-role {
		padding: 1px 6px;
		border: var(--input-border);
		border-radius: 9px;
		color: var(--text-color-disabled);
		font-size: 10px;
	}

	.runtime-script-picker-desc {
		color: var(--text-color);
		line-height: 1.45;
	}

	.runtime-script-picker-extension {
		color: var(--text-color-disabled);
		line-height: 1.45;
	}

	.runtime-script-picker-actions {
		display: flex;
		justify-content: flex-end;
		margin-top: 2px;
	}

	.runtime-script-picker-select {
		position: relative;
		width: auto;
		height: auto;
		padding: 4px 12px;
		border: var(--input-border);
		border-radius: 2px;
		background-color: var(--button-background);
		color: var(--text-color);
		font-family: var(--font-family-normal);
		font-size: 11px;
		cursor: pointer;

		&:hover {
			background-color: var(--button-background-hover);
		}
	}

	.runtime-script-picker-project {
		position: absolute;
		left: 10px;
		bottom: 10px;
		width: auto;
		height: auto;
		padding: 4px 8px;
		border: none;
		background: transparent;
		color: var(--text-color-disabled);
		font-family: var(--font-family-normal);
		font-size: 11px;
		cursor: pointer;

		&:hover {
			color: var(--text-color);
		}
	}
}
</style>
