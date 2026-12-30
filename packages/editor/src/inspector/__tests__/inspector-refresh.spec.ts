import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Inspector } from '@app/inspector/inspector.ts';

const target = { name: 'demo' };
const meta = { guid: 'a1' };
const open = vi.fn();

const original = {
	type: Inspector.type,
	meta: Inspector.meta,
	probe: Inspector.probe
};

beforeEach(() => {
	open.mockReset();
});

afterEach(() => {
	Inspector.type = original.type;
	Inspector.meta = original.meta;
	if (original.probe === undefined) delete Inspector.probe;
	else Inspector.probe = original.probe;
});

describe('Inspector.refresh', () => {
	it('动画声音与骨骼图层处理器在 inspector 初始化前完成注册', async () => {
		await vi.importActual('@app/inspector/animation-sound-layer-page.ts');
		await vi.importActual('@app/inspector/animation-sound-frame-page.ts');
		await vi.importActual('@app/inspector/animation-bone-layer-page.ts');
		expect(typeof Inspector.animSoundLayer?.initialize).toBe('function');
		expect(typeof Inspector.animSoundFrame?.initialize).toBe('function');
		expect(typeof Inspector.animJointLayer?.create).toBe('function');
	});

	it('重置页面 target 后重新打开', () => {
		Inspector.type = 'probe';
		Inspector.meta = meta;
		Inspector.probe = { target, meta, open };
		Inspector.refresh!();
		expect(open).toHaveBeenCalledWith(target, meta);
	});

	it('没有 target 时跳过', () => {
		Inspector.type = 'probe';
		Inspector.meta = meta;
		Inspector.probe = { target: null, meta, open };
		Inspector.refresh!();
		expect(open).not.toHaveBeenCalled();
	});
});
