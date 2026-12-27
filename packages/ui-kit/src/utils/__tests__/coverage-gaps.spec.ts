import { afterEach, describe, expect, it, vi } from 'vitest';
import { readClipboardText, writeClipboardText } from '@ui-kit/utils/clipboard';
import { addClass, removeClass } from '@ui-kit/utils/dom';
import {
	clearElementCapabilities,
	disableElement,
	enableElement,
	getElementCapabilities,
	setElementCapabilities
} from '@ui-kit/utils/element-capabilities';
import { elementDataOf, elementDataValueOf } from '@ui-kit/utils/element-data';
import { EventBus } from '@ui-kit/utils/event-bus';
import { getListConfig } from '@ui-kit/utils/list-config';
import {
	LOCALIZE_EVENT,
	onLocalize,
	requestLocalize,
	WINDOW_LOCALIZE_KEY
} from '@ui-kit/utils/localize-event';
import { createRadioProxy } from '@ui-kit/utils/radio-proxy';
import type { RadioProxyElement } from '@ui-kit/utils/radio-proxy';
import { Timer } from '@ui-kit/utils/timer';
import { TreeDataContext } from '@ui-kit/utils/tree-data-context';

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	vi.useRealTimers();
	delete (globalThis as { yami?: unknown }).yami;
});

describe('clipboard bridge', () => {
	it('prefers the preload bridge and falls back to navigator.clipboard', async () => {
		const writeText = vi.fn();
		const readText = vi.fn(() => 'from-bridge');
		(globalThis as { yami?: unknown }).yami = {
			sync: { clipboardWriteText: writeText, clipboardReadText: readText }
		};
		writeClipboardText('hello');
		expect(writeText).toHaveBeenCalledWith('hello');
		expect(readClipboardText()).toBe('from-bridge');

		delete (globalThis as { yami?: unknown }).yami;
		const navigatorWrite = vi.fn(async () => undefined);
		Object.defineProperty(navigator, 'clipboard', {
			configurable: true,
			value: { writeText: navigatorWrite }
		});
		writeClipboardText('fallback');
		expect(navigatorWrite).toHaveBeenCalledWith('fallback');
		expect(readClipboardText()).toBe('');

		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		navigatorWrite.mockRejectedValueOnce(new Error('denied'));
		writeClipboardText('fail');
		await vi.waitFor(() => expect(warn).toHaveBeenCalled());
	});
});

describe('localize event', () => {
	it('dispatches and listens for localize details', () => {
		const el = document.createElement('div');
		const listener = vi.fn();
		onLocalize(el, listener);
		requestLocalize(el, { kind: 'title', text: 'Hello' });
		expect(listener).toHaveBeenCalledWith({ kind: 'title', text: 'Hello' });
		expect(LOCALIZE_EVENT).toBe('yami-localize');
		expect(WINDOW_LOCALIZE_KEY).toBeTruthy();
	});
});

describe('event bus error isolation', () => {
	it('keeps dispatching when a listener throws and supports once unsubscribe', () => {
		EventBus.clear();
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const after = vi.fn();
		EventBus.on('boom', () => {
			throw new Error('listener failed');
		});
		EventBus.on('boom', after);
		expect(() => EventBus.emit('boom')).not.toThrow();
		expect(after).toHaveBeenCalledTimes(1);
		expect(error).toHaveBeenCalled();

		const once = vi.fn();
		const off = EventBus.once('single', once);
		off();
		EventBus.emit('single', 1);
		expect(once).not.toHaveBeenCalled();
	});
});

describe('list config drag hook', () => {
	it('reads and writes onDragStart', () => {
		const el = document.createElement('div');
		const handler = vi.fn();
		getListConfig(el).onDragStart = handler;
		expect(getListConfig(el).onDragStart).toBe(handler);
		getListConfig(el).onDragStart = undefined;
		expect(getListConfig(el).onDragStart).toBeUndefined();
	});
});

describe('Timer', () => {
	it('fires on timeout, finish and remove cancel pending timers', () => {
		vi.useFakeTimers();
		const fired = vi.fn();
		const timer = new Timer({ duration: 100, callback: fired });
		timer.add();
		vi.advanceTimersByTime(100);
		expect(fired).toHaveBeenCalledTimes(1);
		expect(fired).toHaveBeenCalledWith(timer);
		expect(timer.elapsed).toBe(100);

		const finished = vi.fn();
		const second = new Timer({ duration: 100, callback: finished });
		second.add();
		second.finish();
		expect(finished).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(200);
		expect(finished).toHaveBeenCalledTimes(1);

		const removed = vi.fn();
		const third = new Timer({ duration: 100, callback: removed });
		third.add();
		third.remove();
		vi.advanceTimersByTime(200);
		expect(removed).not.toHaveBeenCalled();
	});
});

describe('element capabilities', () => {
	it('merges, invokes, clears and falls back to DOM classes', () => {
		const el = document.createElement('div');
		const enable = vi.fn();
		const disable = vi.fn();
		setElementCapabilities(el, { enable });
		setElementCapabilities(el, { disable });
		expect(getElementCapabilities(el)).toEqual({ enable, disable });
		enableElement(el);
		expect(enable).toHaveBeenCalledTimes(1);
		disableElement(el);
		expect(disable).toHaveBeenCalledTimes(1);
		clearElementCapabilities(el);
		expect(getElementCapabilities(el)).toBeUndefined();

		const legacy = document.createElement('div') as HTMLElement & {
			enable?: () => void;
			disable?: () => void;
		};
		const legacyEnable = vi.fn();
		const legacyDisable = vi.fn();
		legacy.enable = legacyEnable;
		legacy.disable = legacyDisable;
		enableElement(legacy);
		disableElement(legacy);
		expect(legacyEnable).toHaveBeenCalledTimes(1);
		expect(legacyDisable).toHaveBeenCalledTimes(1);

		const plain = document.createElement('div');
		enableElement(plain);
		expect(plain.classList.contains('disabled')).toBe(false);
		disableElement(plain);
		expect(plain.classList.contains('disabled')).toBe(true);
	});
});

describe('element data and tree data', () => {
	it('reads element data and own dataValue', () => {
		const el = document.createElement('div');
		elementDataOf<{ value?: string }>(el).value = 'stored';
		expect(elementDataOf<{ value?: string }>(el).value).toBe('stored');
		expect(elementDataValueOf(null)).toBeUndefined();
		expect(elementDataValueOf({ dataValue: 3 })).toBe(3);
		expect(elementDataValueOf({})).toBeUndefined();
	});

	it('creates tree items with extra fields', () => {
		const ctx = new TreeDataContext({ items: [], settings: {} }, 'items');
		expect(ctx.createItem('id-1', 'Name', { extra: true })).toEqual({
			name: 'Name',
			value: 'id-1',
			extra: true
		});
	});
});

describe('radio proxy events and enable state', () => {
	it('enables write/input events and toggles disabled state', () => {
		const proxy = createRadioProxy() as unknown as RadioProxyElement;
		proxy.id = 'group-events';
		proxy.setAttribute('name', 'group-events');
		elementDataOf<RadioProxyElement>(proxy).dataValue = null;
		document.body.appendChild(proxy);

		const onWrite = vi.fn();
		const onInput = vi.fn();
		proxy.on('write', onWrite);
		proxy.on('input', onInput);
		expect(proxy.writeEventEnabled).toBe(true);
		expect(proxy.inputEventEnabled).toBe(true);
		proxy.write('a');
		expect(onWrite).toHaveBeenCalledTimes(1);
		proxy.input('b');
		expect(onInput).toHaveBeenCalledTimes(1);

		proxy.disable();
		expect(proxy.classList.contains('disabled')).toBe(true);
		proxy.enable();
		expect(proxy.classList.contains('disabled')).toBe(false);
		proxy.remove();
	});
});

describe('dom class helpers', () => {
	it('handles missing elements and toggles classes', () => {
		expect(addClass(null, 'a')).toBe(false);
		expect(removeClass({}, 'a')).toBe(false);
		const el = document.createElement('div');
		expect(addClass(el, 'a')).toBe(true);
		expect(addClass(el, 'a')).toBe(false);
		expect(removeClass(el, 'a')).toBe(true);
		expect(removeClass(el, 'a')).toBe(false);
	});
});
