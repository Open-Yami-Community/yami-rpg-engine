import { describe, expect, it, vi } from 'vitest';
import { elementDataOf } from '@open-yami/ui-kit';

const sceneMock = vi.hoisted(() => ({ list: {} as Record<string, unknown> }));

vi.mock('@app/scene/scene-window.ts', () => ({ Scene: sceneMock }));
vi.mock('@app/engine/codec/codec.ts', () => ({ Codec: {} }));
vi.mock('@app/module/tree-utils.ts', () => ({ find_dItem: vi.fn() }));
vi.mock('@app/engine/layout/layout.ts', () => ({
	headNavOf: (head: HTMLElement | null) =>
		(head?.closest('.group')?.querySelector('.nav-bar') as HTMLElement | null) ?? null,
	lastNavItemOf: (nav: HTMLElement | null) =>
		(nav?.lastElementChild as HTMLElement | null) ?? null
}));
vi.mock('@app/i18n', () => ({
	getYamiI18n: () => ({ global: { t: (key: string) => key } })
}));
vi.mock('@app/utils/clipboard', () => ({ GlobalClipboard: {} }));
vi.mock('@app/utils/object', () => ({ clone: (value: unknown) => value }));
vi.mock('@app/utils/text-box-api', () => ({ textBoxApiOf: vi.fn() }));
vi.mock('@app/utils/element-utils.ts', () => ({
	dispatchChangeEvent: vi.fn(),
	rect: (element: HTMLElement) => element.getBoundingClientRect()
}));

import '@app/scene/scene-list.ts';

const rectOf = (left: number, width: number): DOMRect =>
	({
		left,
		right: left + width,
		top: 0,
		bottom: 0,
		width,
		height: 0,
		x: left,
		y: 0,
		toJSON: () => ({})
	}) as DOMRect;

const buildHead = () => {
	const group = document.createElement('div');
	group.className = 'group';
	const nav = document.createElement('div');
	nav.className = 'nav-bar';
	const tab = document.createElement('div');
	tab.className = 'nav-item';
	nav.appendChild(tab);
	const page = document.createElement('div');
	const head = document.createElement('div');
	page.appendChild(head);
	group.append(nav, page);
	document.body.appendChild(group);
	page.getBoundingClientRect = () => rectOf(0, 400);
	nav.getBoundingClientRect = () => rectOf(0, 400);
	tab.getBoundingClientRect = () => rectOf(0, 120);
	return { page, head };
};

describe('Scene.list.updateHead', () => {
	it('从列表元素读取 page/head 并铺满剩余宽度', () => {
		const listElement = document.createElement('div');
		sceneMock.list.element = listElement;
		const { page, head } = buildHead();
		elementDataOf<{ page: HTMLElement; head: HTMLElement }>(listElement).page = page;
		elementDataOf<{ page: HTMLElement; head: HTMLElement }>(listElement).head = head;

		(sceneMock.list as { updateHead?: () => void }).updateHead!();

		expect(head.style.left).toBe('120px');
		expect(head.style.width).toBe('280px');
	});

	it('分组页签尚未渲染时退回整宽', () => {
		const listElement = document.createElement('div');
		sceneMock.list.element = listElement;
		const { page, head } = buildHead();
		head.parentNode?.removeChild(head);
		document.body.appendChild(head);
		elementDataOf<{ page: HTMLElement; head: HTMLElement }>(listElement).page = page;
		elementDataOf<{ page: HTMLElement; head: HTMLElement }>(listElement).head = head;

		(sceneMock.list as { updateHead?: () => void }).updateHead!();

		expect(head.style.left).toBe('0px');
		expect(head.style.width).toBe('400px');
	});
});
