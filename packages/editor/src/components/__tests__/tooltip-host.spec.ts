import { afterEach, describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import TooltipHost from '@app/components/TooltipHost.vue';
import { getTooltipStore } from '@app/stores/tooltip';

describe('TooltipHost', () => {
	afterEach(() => {
		getTooltipStore().close();
		document.body.innerHTML = '';
	});

	it('根据指针位置设置带单位的固定定位坐标', async () => {
		const wrapper = mount(TooltipHost, { attachTo: document.body });
		getTooltipStore().show({ content: 'tip', clientX: 120, clientY: 80 });
		await nextTick();
		await nextTick();
		await nextTick();
		expect((wrapper.element as HTMLElement).style.left).toBe('130px');
		expect((wrapper.element as HTMLElement).style.top).toBe('95px');
		wrapper.unmount();
	});
});
