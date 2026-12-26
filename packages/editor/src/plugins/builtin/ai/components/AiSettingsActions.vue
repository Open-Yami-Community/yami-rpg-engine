<template>
	<div class="text">
		{{ t('components.setting-ai-resourceIndex.label') }}
	</div>
	<div id="setting-ai-resourceIndex-box">
		<span id="setting-ai-resourceIndex-status">{{ indexStatusText }}</span>
		<button
			id="setting-ai-resourceIndex-build"
			type="button"
			:disabled="indexing"
			@click="onBuildResourceIndex"
		>
			{{ t('components.setting-ai-resourceIndex-build.content') }}
		</button>
	</div>
	<div class="text">
		{{ t('components.setting-ai-connection.label') }}
	</div>
	<div id="setting-ai-test-box">
		<button id="setting-ai-test" type="button" :disabled="testing" @click="onTestAi">
			{{ t('components.setting-ai-test.content') }}
		</button>
		<span id="setting-ai-test-result">
			<template v-if="testStatus === 'testing'">
				{{ t('components.setting-ai-test-testing.content') }}
			</template>
			<template v-else-if="testStatus === 'ok'">
				{{ t('components.setting-ai-test-ok.content') }}
			</template>
			<template v-else-if="testStatus === 'fail'">
				{{ t('components.setting-ai-test-fail.content') }}
				{{ testDetail }}
			</template>
		</span>
	</div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { invokePluginMain } from '@app/services/ipc/plugin-ipc.ts';
import { AI_MAIN_METHODS, AI_PLUGIN_ID } from '../constants.ts';
import type { AiChatTestResult } from '../ipc/api.ts';
import { getAiConfig } from '../services/config.ts';
import { rebuildResourceIndex, resourceIndexStatus } from '../services/resource-index/index.ts';

const { t } = useI18n();

const testing = ref(false);
const testStatus = ref<'' | 'testing' | 'ok' | 'fail'>('');
const testDetail = ref('');
const indexing = computed(() => resourceIndexStatus.state === 'building');
const indexStatusText = computed(() => {
	const status = resourceIndexStatus;
	if (status.state === 'building') {
		return `${t('components.setting-ai-resourceIndex-building.content')} ${status.progress.done}/${status.progress.total}`;
	}
	if (status.state === 'ready') {
		return `${t('components.setting-ai-resourceIndex-ready.content')} ${status.total} ${t('components.setting-ai-resourceIndex-unit.content')}`;
	}
	if (status.state === 'error') {
		return t('components.setting-ai-resourceIndex-error.content');
	}
	return t('components.setting-ai-resourceIndex-idle.content');
});

function onBuildResourceIndex(): void {
	if (indexing.value) return;
	void rebuildResourceIndex();
}

async function onTestAi(): Promise<void> {
	if (testing.value) return;
	testing.value = true;
	testStatus.value = 'testing';
	testDetail.value = '';
	try {
		const result = await invokePluginMain<AiChatTestResult>(
			AI_PLUGIN_ID,
			AI_MAIN_METHODS.chatTest,
			{ config: getAiConfig() }
		);
		if (result.ok) {
			testStatus.value = 'ok';
		} else {
			testStatus.value = 'fail';
			testDetail.value = result.message;
		}
	} catch (error) {
		testStatus.value = 'fail';
		testDetail.value = (error as Error).message;
	} finally {
		testing.value = false;
	}
}
</script>

<style lang="scss">
#setting-ai-resourceIndex-box {
	display: flex;
	align-items: center;
	min-height: 28px;
	column-gap: 8px;
}

#setting-ai-resourceIndex-status {
	flex: 1;
	min-width: 0;
	color: var(--text-color-unit);
	font-size: 12px;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

#setting-ai-resourceIndex-build {
	position: static;
	width: auto;
	height: 24px;
	padding: 0 12px;
}

#setting-ai-test-box {
	display: flex;
	align-items: center;
	min-height: 28px;
	column-gap: 8px;
}

#setting-ai-test {
	position: static;
	width: auto;
	height: 24px;
	padding: 0 12px;
	background-color: var(--tab-item-background);
	color: var(--text-color);
	border: var(--tab-item-border);
	border-radius: 2px;
	cursor: pointer;
	font-family: inherit;
	font-size: 12px;
}

#setting-ai-test:hover:not(:disabled) {
	background-color: var(--tab-item-background-hover);
}

#setting-ai-test:disabled {
	opacity: 0.5;
	cursor: default;
}

#setting-ai-test-result {
	font-size: 12px;
	color: var(--text-color-unit);
	word-break: break-word;
}
</style>
