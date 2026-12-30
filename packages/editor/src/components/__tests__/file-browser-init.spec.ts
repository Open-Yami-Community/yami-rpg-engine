import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import FileBrowser from '@app/components/file-browser/FileBrowser.vue';
import { getBrowserStore } from '@app/stores/browser';
import { Menu } from '@app/components/menu-list.ts';
import { Window } from '@app/tools/window-object.ts';
import { runtimeScriptFocus } from '@app/plugins/runtime-bridge';

vi.mock('electron', () => ({
	ipcRenderer: {
		sendSync: () => false,
		invoke: () => Promise.resolve('')
	}
}));

function appendItem(content: HTMLElement): HTMLElement & { file: { name: string; path: string } } {
	const item = document.createElement('div') as unknown as HTMLElement & {
		file: { name: string; path: string };
	};
	item.classList.add('selected');
	item.file = { name: 'a.png', path: 'a.png' };
	content.appendChild(item);
	return item;
}

describe('FileBrowser 初始化事件注册（时序回归保护）', () => {
	it('挂载后右键项目派发 popup 事件（initialize 重试机制修复时序竞态）', async () => {
		document.body.innerHTML = '';
		const container = document.createElement('div');
		container.id = 'project-browser';
		container.className = 'file-browser';
		document.body.appendChild(container);
		const page = document.createElement('div');
		page.id = 'project';
		document.body.appendChild(page);
		const wrapper = mount(FileBrowser, {
			props: { id: 'project-browser' },
			attachTo: container
		});
		await new Promise((resolve) => setTimeout(resolve, 600));
		// store 现在持有的是 **YMFileBrowser 实例**：pane 句柄是组件实例，DOM 走 `body.el`
		const Browser = getBrowserStore().getBrowser();
		const body = Browser?.body;
		expect(body).toBeTruthy();
		expect(body!.el).toBeTruthy();
		const content = body!.el!.querySelector('.file-body-content') as HTMLElement;
		const item = appendItem(content);
		const listener = vi.fn();
		// 事件注册走实例的 `on()`；元素只用来派发原生指针事件
		body!.on!('popup', listener);
		item.dispatchEvent(new PointerEvent('pointerdown', { button: 2, bubbles: true }));
		item.dispatchEvent(new PointerEvent('pointerup', { button: 2, bubbles: true }));
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(listener).toHaveBeenCalled();
		wrapper.unmount();
		container.remove();
		page.remove();
	});
});

describe('FileBrowser 右击创建菜单', () => {
	it('creatable 文件夹右键菜单包含创建子菜单和脚本扩展入口', () => {
		const popup = vi.spyOn(Menu, 'popup').mockImplementation(() => {});
		const openWith = vi
			.spyOn(
				Window as {
					openWith: (id: string, prepare?: (() => void) | null) => void;
				},
				'openWith'
			)
			.mockImplementation(() => {});
		const initialNonce = runtimeScriptFocus.value.nonce;
		const body = {
			getDirName: () => 'Assets',
			createFolder: vi.fn()
		};
		const store = getBrowserStore();
		store.setComponent({
			links: {
				browser: { display: 'normal' },
				nav: { getSelections: () => [{ path: 'Assets' }] },
				body
			},
			body
		} as never);
		const pane = document.createElement('div');
		pane.className = 'file-body-pane';
		document.body.appendChild(pane);

		store.bodyPopup({ raw: { target: pane }, clientX: 12, clientY: 34 } as never);

		expect(popup).toHaveBeenCalledTimes(1);
		const items = popup.mock.calls[0][1];
		const createMenu = items.find((item) => item.submenu);
		expect(createMenu?.label).toBe('menuFileBrowser.create');
		const labels = createMenu!.submenu!.map((item) => item.label);
		expect(labels).toContain('menuFileBrowser.create.folder');
		expect(labels).toContain('menuFileBrowser.create.actor');
		expect(labels).toContain('menuFileBrowser.create.script');
		const folderItem = createMenu!.submenu!.find(
			(item) => item.label === 'menuFileBrowser.create.folder'
		);
		folderItem?.click?.();
		expect(body.createFolder).toHaveBeenCalledTimes(1);
		const scriptMenu = createMenu!.submenu!.find(
			(item) => item.label === 'menuFileBrowser.create.script'
		);
		expect(scriptMenu!.submenu!.map((item) => item.label ?? item.type)).toEqual([
			'menuFileBrowser.create.script.scene',
			'menuFileBrowser.create.script.ui',
			'separator',
			'menuFileBrowser.create.script.manage'
		]);
		const scriptItems = scriptMenu!.submenu!;
		scriptItems.find((item) => item.label === 'menuFileBrowser.create.script.scene')?.click?.();
		expect(runtimeScriptFocus.value).toEqual({
			role: 'scene',
			nonce: initialNonce + 1
		});
		expect(openWith).toHaveBeenLastCalledWith('extensions', null);
		scriptItems.find((item) => item.label === 'menuFileBrowser.create.script.ui')?.click?.();
		expect(runtimeScriptFocus.value).toEqual({
			role: 'ui',
			nonce: initialNonce + 2
		});
		scriptItems
			.find((item) => item.label === 'menuFileBrowser.create.script.manage')
			?.click?.();
		expect(runtimeScriptFocus.value).toEqual({
			role: undefined,
			nonce: initialNonce + 3
		});
		expect(openWith).toHaveBeenCalledTimes(3);

		openWith.mockRestore();
		popup.mockRestore();
		store.setComponent(null);
		document.body.innerHTML = '';
	});
});
