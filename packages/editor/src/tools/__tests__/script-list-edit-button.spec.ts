import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScriptListInterface, handleScriptListEvent } from '@app/tools/script-list.ts';
import { File } from '@app/file/file-system-core.ts';
import { elementDataOf } from '@app/utils/element-data';
import { runtimeRegistryState } from '@app/plugins/runtime-bridge';

describe('ScriptList 编辑按钮（行元素数据回归）', () => {
	let list: HTMLElement;
	let row: HTMLElement;
	let box: HTMLElement;
	let originalGetPath: typeof File.getPath;

	const fire = (target: EventTarget, type: 'pointerdown' | 'pointerup'): void => {
		const event = new PointerEvent(type, { bubbles: true, button: 0 });
		target.dispatchEvent(event);
		handleScriptListEvent(list, type, event);
	};

	/** `File.getPath` 的签名是 `FileMethod | null`，直接 spyOn 推不出类型，手工换一个记录用替身 */
	const stubGetPath = (): ReturnType<typeof vi.fn> => {
		const getPath = vi.fn(() => 'C:/project/Assets/script-1.js');
		File.getPath = getPath as unknown as typeof File.getPath;
		return getPath;
	};

	beforeEach(() => {
		document.body.innerHTML = '';
		originalGetPath = File.getPath;
		list = document.createElement('div');
		list.className = 'tree-list';
		row = document.createElement('div');
		row.className = 'node-item';
		box = document.createElement('div');
		box.className = 'box script-edit-button';
		row.appendChild(box);
		list.appendChild(row);
		document.body.appendChild(list);
	});

	afterEach(() => {
		File.getPath = originalGetPath;
		runtimeRegistryState.scripts = [];
		document.body.innerHTML = '';
	});

	it('按行元素数据里的 item 打开脚本（不再读元素属性 item）', () => {
		elementDataOf<{ item?: { id: string } }>(row).item = { id: 'script-1' };
		const getPath = stubGetPath();

		new ScriptListInterface().initialize(list as never);
		fire(box, 'pointerdown');
		fire(box, 'pointerup');

		expect(getPath).toHaveBeenCalledWith('script-1');
	});

	it('选择运行时脚本时初始化声明参数默认值并保存', () => {
		runtimeRegistryState.scripts = [
			{
				id: 'runtime-script-1',
				title: 'Runtime Script',
				role: 'scene',
				parameters: [
					{ key: 'speed', type: 'number', default: 3 },
					{ key: 'enabled', type: 'boolean', default: true }
				]
			}
		];
		const scriptList = new ScriptListInterface();
		const script = { id: '', enabled: true, parameters: {} as Record<string, unknown> };
		scriptList.script = script;
		scriptList.target = { save: vi.fn() } as never;
		scriptList.input('runtime-script-1');
		expect(script.parameters).toEqual({ speed: 3, enabled: true });
		expect(
			(scriptList.target as unknown as { save: ReturnType<typeof vi.fn> }).save
		).toHaveBeenCalled();
	});

	it('行上没有脚本项时安全 no-op（不抛错）', () => {
		const getPath = stubGetPath();

		new ScriptListInterface().initialize(list as never);
		expect(() => {
			fire(box, 'pointerdown');
			fire(box, 'pointerup');
		}).not.toThrow();
		expect(getPath).not.toHaveBeenCalled();
	});
});
