import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { mount, type VueWrapper } from '@vue/test-utils';
import { nextTick } from 'vue';
import { Menu } from '@app/components/menu-list';
import TextBox from '@app/components/common/TextBox.vue';
import TextArea from '@app/components/common/TextArea.vue';
import { Selection } from '../text-capture.ts';

vi.mock('@app/components/menu-list', () => ({
	Menu: { popup: vi.fn() }
}));

const mounted: VueWrapper[] = [];

const makeTextBox = (id: string, menu?: string): HTMLInputElement => {
	const wrapper = mount(TextBox, {
		props: { id, modelValue: '' },
		attachTo: document.body
	});
	if (menu) wrapper.element.setAttribute('menu', menu);
	mounted.push(wrapper);
	return wrapper.find('input').element as HTMLInputElement;
};

const rightClick = async (input: HTMLInputElement): Promise<void> => {
	input.focus();
	input.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
	input.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 2 }));
	await new Promise((resolve) => setTimeout(resolve, 0));
	await nextTick();
};

beforeEach(() => {
	setActivePinia(createPinia());
	vi.mocked(Menu.popup).mockClear();
});

afterEach(() => {
	for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

const stubExecCommand = (): {
	calls: [string, boolean, string][];
	restore: () => void;
} => {
	const original = document.execCommand;
	const calls: [string, boolean, string][] = [];
	document.execCommand = ((command: string, showUI: boolean, value: string) => {
		calls.push([command, showUI, value]);
		return true;
	}) as typeof document.execCommand;
	return {
		calls,
		restore: () => {
			document.execCommand = original;
		}
	};
};

describe('文本捕获：输入框右键绑定', () => {
	it('.text-box 的 input 在 initialize 时绑定并能弹出菜单', async () => {
		const input = makeTextBox('probe-box', 'tag');
		Selection.initialize!();

		await rightClick(input);

		expect(Menu.popup).toHaveBeenCalledTimes(1);
	});

	it('initialize 之后挂载的输入框也能触发右键菜单', async () => {
		Selection.initialize!();
		const input = makeTextBox('late-probe-box', 'tag');

		await rightClick(input);

		expect(Menu.popup).toHaveBeenCalledTimes(1);
	});

	it('排除项（color-hex）不弹菜单', async () => {
		const input = makeTextBox('color-hex', 'tag');
		Selection.initialize!();

		await rightClick(input);

		expect(Menu.popup).not.toHaveBeenCalled();
	});

	it('没有 history 的输入框（搜索框）不中断菜单', async () => {
		const input = makeTextBox('search-probe');
		delete (input as HTMLInputElement & { history?: unknown }).history;
		Selection.initialize!();

		await rightClick(input);

		expect(Menu.popup).toHaveBeenCalledTimes(1);
	});

	it('数字框等非 .text-box 的 input 不套文本标记菜单', async () => {
		const input = document.createElement('input');
		input.id = 'number-probe';
		document.body.appendChild(input);
		Selection.initialize!();

		await rightClick(input);

		expect(Menu.popup).not.toHaveBeenCalled();
		input.remove();
	});

	it('Selection.wrap 通过 TextBox 组件 API 插入标记文本', async () => {
		const wrapper = mount(TextBox, {
			props: { id: 'capture-textbox', modelValue: 'abc' },
			attachTo: document.body
		});
		await nextTick();
		const input = wrapper.find('input').element as HTMLInputElement;
		input.focus();
		input.setSelectionRange(1, 2);
		const { calls, restore } = stubExecCommand();
		Selection.target = input as never;
		Selection.inserting = true;
		Selection.wrap!({ prefix: '<b>', suffix: '</b>' });
		expect(calls).toEqual([['insertText', false, '<b>b</b>']]);
		restore();
		wrapper.unmount();
	});

	it('Selection.wrap 通过 TextArea 组件 API 插入标记文本', async () => {
		const wrapper = mount(TextArea, {
			props: { id: 'capture-textarea', modelValue: 'xyz' },
			attachTo: document.body
		});
		await nextTick();
		const input = wrapper.find('textarea').element as HTMLTextAreaElement;
		input.focus();
		input.setSelectionRange(1, 2);
		const { calls, restore } = stubExecCommand();
		Selection.target = input as never;
		Selection.inserting = true;
		Selection.wrap!({ prefix: '<i>', suffix: '</i>' });
		expect(calls).toEqual([['insertText', false, '<i>y</i>']]);
		restore();
		wrapper.unmount();
	});
});
