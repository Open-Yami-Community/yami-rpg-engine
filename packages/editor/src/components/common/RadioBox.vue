<template>
	<YMRadioBox
		ref="ym"
		:name="props.name"
		:value="props.value"
		:standard="isStandard"
		:disabled="props.disabled"
		:selected="isSelected"
		:id="props.id"
		@select="onSelect"
	>
		<slot />
	</YMRadioBox>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, useAttrs, watch } from 'vue';
import { YMRadioBox, setElementCapabilities } from '@open-yami/ui-kit';
import {
	createRadioProxy,
	radioProxyEvents,
	radioProxyMap,
	type RadioProxyElement,
	type RadioRelationEntry
} from '@open-yami/ui-kit';
import { number as numberPattern } from '@app/utils/regexp';

interface Props {
	id?: string;
	name: string;
	value: string | number | boolean;
	standard?: boolean;
	disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
	standard: false,
	disabled: false
});

const emit = defineEmits<{
	write: [value: number | string | boolean];
	input: [value: number | string | boolean];
	change: [value: number | string | boolean];
}>();

const ym = ref<{
	root: HTMLElement | null;
	select(): void;
} | null>(null);
const root = computed<HTMLElement | null>(() => ym.value?.root ?? null);

const state = reactive({
	proxy: null as RadioProxyElement | null,
	dataValue: '' as number | string | boolean
});

const isSelected = ref(false);

const attrs = useAttrs();
const isStandard = computed(
	() => props.standard || (typeof attrs.class === 'string' && /\bstandard\b/.test(attrs.class))
);

const read = (): number | string | boolean | null | undefined =>
	state.proxy?.read() as number | string | boolean | null | undefined;
const write = (value: number | string | boolean): void => {
	state.proxy?.write(value);
};
const input = (value: number | string | boolean): void => {
	state.proxy?.input(value);
};
const enable = (): void => {
	state.proxy?.enable();
};
const disable = (): void => {
	state.proxy?.disable();
};
const relate = (entries: RadioRelationEntry[]): void => {
	state.proxy?.relate(entries);
};
const syncSelected = (): void => {
	isSelected.value = state.proxy?.read() === state.dataValue;
};

const onSelect = (): void => {
	const proxy = state.proxy;
	if (!proxy) return;
	if (!isSelected.value) {
		proxy.input(state.dataValue);
	} else if (proxy.cancelable) {
		proxy.reset();
	}
};

defineExpose({ read, write, input, enable, disable, relate, root });

watch(
	() => props.disabled,
	(val) => (val ? disable() : enable())
);

watch(
	() => radioProxyEvents[props.name],
	(event) => {
		if (!event || !state.proxy) return;
		switch (event.type) {
			case 'write':
				emit('write', event.value as number | string | boolean);
				break;
			case 'input':
				emit('input', event.value as number | string | boolean);
				break;
			case 'change':
				emit('change', state.proxy.read() as number | string | boolean);
				break;
		}
		syncSelected();
	},
	{ flush: 'sync' }
);

onMounted(() => {
	const el = root.value;
	if (!el) return;

	const string = String(props.value ?? '');
	const isNumber = numberPattern.test(string);
	state.dataValue = isNumber
		? parseFloat(string)
		: string === 'false'
			? false
			: string === 'true'
				? true
				: string;

	let proxy = radioProxyMap[props.name] as RadioProxyElement;
	let isNewProxy = false;
	if (proxy === undefined) {
		proxy = createRadioProxy() as RadioProxyElement;
		proxy.id = props.name;
		proxy.style.display = 'none';
		radioProxyMap[proxy.id] = proxy;
		isNewProxy = true;
	}
	state.proxy = proxy;

	if (isNewProxy) {
		el.appendChild(proxy);
	}

	if (props.disabled) disable();

	setElementCapabilities(el, { enable, disable });

	syncSelected();
});
</script>
