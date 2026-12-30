import { beforeEach, describe, expect, it } from 'vitest';
import { Cursor, usePointerObjectWindow } from '@app/composables/usePointerObjectWindow';

describe('usePointerObjectWindow（指针样式控制器 composable：状态 + open/close）', () => {
	beforeEach(() => {
		for (const className of Cursor.classes) {
			Cursor.close(className);
		}
	});

	it('open 为指针区域添加 className', () => {
		const cursor = usePointerObjectWindow();
		cursor.open('cursor-grab');
		expect(cursor.classes.has('cursor-grab')).toBe(true);
	});

	it('close 移除 className', () => {
		const cursor = usePointerObjectWindow();
		cursor.open('cursor-grab');
		cursor.close('cursor-grab');
		expect(cursor.classes.has('cursor-grab')).toBe(false);
	});

	it('composable 与 Cursor 单例共享同一份状态', () => {
		const cursor = usePointerObjectWindow();
		cursor.open('cursor-wait');
		expect(Cursor.classes.has('cursor-wait')).toBe(true);
		Cursor.close('cursor-wait');
		expect(cursor.classes.has('cursor-wait')).toBe(false);
	});
});
