import { screenScrollData } from '@app/engine/screen-scroll-data';
import { Palette } from './palette.ts';
import { hide, show } from '@app/utils/element-utils.ts';
import { Scene } from '@app/scene/scene-window.ts';
import { Timer } from '@app/utils/timer';
import { getPaletteStore } from '@app/stores/palette';
import type { YamiEvent } from '@app/types/editor-event';
import { clamp } from '@app/utils/math';

const marqueeSelection = (el: unknown): HTMLElement | null =>
	el instanceof HTMLElement ? el.querySelector(':scope > .selection') : null;

let skipScroll = false;

Palette.skipScrollEvent = () => {
	if (!getPaletteStore().scrollable) return;
	skipScroll = true;
	requestAnimationFrame(() => {
		skipScroll = false;
	});
};

Palette.switchScroll = function (this: typeof Palette, enabled = !getPaletteStore().scrollable) {
	getPaletteStore().scrollable = enabled;
};

Palette.switchPriority = function (
	this: typeof Palette,
	enabled = getPaletteStore().mode !== 'priority'
) {
	if (this.marquee.visible) {
		if (enabled) hide(marqueeSelection(this.marquee));
		else show(marqueeSelection(this.marquee));
	}
	getPaletteStore().mode = enabled ? 'priority' : 'normal';
	this.requestRendering();
};

Palette.switchTag = function (this: typeof Palette, enabled = getPaletteStore().mode !== 'tag') {
	if (this.marquee.visible) {
		if (enabled) hide(marqueeSelection(this.marquee));
		else show(marqueeSelection(this.marquee));
	}
	getPaletteStore().mode = enabled ? 'tag' : 'normal';
	this.requestRendering();
};

Palette.switchTerrain = function (
	this: typeof Palette,
	enabled = getPaletteStore().mode !== 'terrain'
) {
	if (this.marquee.visible) {
		if (enabled) hide(marqueeSelection(this.marquee));
		else show(marqueeSelection(this.marquee));
	}
	getPaletteStore().mode = enabled ? 'terrain' : 'normal';
	this.requestRendering();
};

Palette.switchEdit = function (this: typeof Palette, enabled = getPaletteStore().mode !== 'edit') {
	if (this.marquee.visible) {
		if (enabled) hide(marqueeSelection(this.marquee));
		else show(marqueeSelection(this.marquee));
	}
	getPaletteStore().mode = enabled ? 'edit' : 'normal';
	this.requestRendering();
};

Palette.windowResize = function (this: typeof Palette, _event: YamiEvent) {
	if (this.body.clientWidth === 0) {
		return this.suspend();
	}
	this.updateHead();
	switch (getPaletteStore().state) {
		case 'open':
			this.resize();
			this.requestRendering();
			break;
		case 'suspended':
			this.resume();
			break;
	}
}.bind(Palette);

Palette.themechange = function (this: typeof Palette, event: YamiEvent) {
	switch (event.value) {
		case 'light':
			this.gridColor = 'rgba(0, 0, 0, 0.5)';
			break;
		case 'dark':
			this.gridColor = 'rgba(255, 255, 255, 0.5)';
			break;
	}
	this.requestRendering();
}.bind(Palette);

Palette.screenKeydown = function (this: typeof Palette, event: KeyboardEvent) {
	switch (event.code) {
		case 'Space':
			event.preventDefault();
			break;
	}
	if (getPaletteStore().state === 'open' && Palette.dragging === null) {
		switch (event.code) {
			case 'Enter':
			case 'NumpadEnter': {
				event.stopPropagation();
				if (event.ctrlKey || event.metaKey) {
					Palette.editSelection();
				} else {
					Palette.openSelection();
				}
				break;
			}
			case 'ArrowLeft':
			case 'ArrowUp':
			case 'ArrowRight':
			case 'ArrowDown': {
				event.preventDefault();
				const marquee = Palette.marquee;
				if (!marquee.visible) return;
				const tileset = getPaletteStore().tileset;
				const hframes = tileset.width;
				const vframes = tileset.height;
				let mx = marquee.x;
				let my = marquee.y;
				let mw = marquee.width;
				let mh = marquee.height;
				if (event.shiftKey) {
					const ox = marquee.originX;
					const oy = marquee.originY;
					switch (event.code) {
						case 'ArrowLeft':
							if (mx === ox && mw > 1) {
								mw--;
							} else {
								mx--;
								mw++;
							}
							break;
						case 'ArrowRight':
							if (mx === ox) {
								mw++;
							} else {
								mx++;
								mw--;
							}
							break;
						case 'ArrowUp':
							if (my === oy && mh > 1) {
								mh--;
							} else {
								my--;
								mh++;
							}
							break;
						case 'ArrowDown':
							if (my === oy) {
								mh++;
							} else {
								my++;
								mh--;
							}
							break;
					}
					if (mx >= 0 && mx + mw <= hframes && my >= 0 && my + mh <= vframes) {
						marquee.select(mx, my, mw, mh);
						Palette.selectTiles(mx, my, mw, mh);
						Palette.scrollToSelection(true);
						Scene.requestRendering!();
					}
					return;
				}
				let offsetX = 0;
				let offsetY = 0;
				switch (event.code) {
					case 'ArrowLeft':
						offsetX = -1;
						break;
					case 'ArrowUp':
						offsetY = -1;
						break;
					case 'ArrowRight':
						offsetX = +1;
						break;
					case 'ArrowDown':
						offsetY = +1;
						break;
				}
				const x = clamp(mx + offsetX, 0, hframes - mw);
				const y = clamp(my + offsetY, 0, vframes - mh);
				if (mx !== x || my !== y) {
					marquee.select(x, y, mw, mh);
					marquee.originX += x - mx;
					marquee.originY += y - my;
					Palette.selectTiles(x, y, mw, mh);
					Palette.scrollToSelection(false);
					Scene.requestRendering!();
				}
				break;
			}
			case 'Minus':
			case 'NumpadSubtract':
				Palette.setZoom(getPaletteStore().zoom! - 1);
				break;
			case 'Equal':
			case 'NumpadAdd':
				Palette.setZoom(getPaletteStore().zoom! + 1);
				break;
			case 'Digit0':
			case 'Numpad0':
				Palette.setZoom(2);
				break;
		}
	}
};

Palette.screenWheel = (function IIFE() {
	let timerIsWorking = false;
	const timer = new Timer({
		duration: 400,
		callback: (_timer: Timer) => {
			timerIsWorking = false;
			Palette.screen.endScrolling();
		}
	});
	return function (this: typeof Palette, event: WheelEvent) {
		if (getPaletteStore().scrollable) {
			timer.elapsed = 0;
			if (!timerIsWorking) {
				timerIsWorking = true;
				timer.add();
				this.screen.beginScrolling();
			}
		} else {
			event.preventDefault();
			if (event.deltaY !== 0 && this.dragging === null) {
				this.setZoom(getPaletteStore().zoom! + (event.deltaY > 0 ? -1 : 1));
			}
		}
	}.bind(Palette);
})();

Palette.screenUserscroll = function (this: typeof Palette, event: YamiEvent) {
	if (skipScroll) return;
	const scrollable = getPaletteStore().scrollable;
	if (event.type === 'scroll' ? !scrollable : scrollable) return;
	if (getPaletteStore().state === 'open') {
		screenScrollData(this.screen).rawScrollLeft = this.screen.scrollLeft;
		screenScrollData(this.screen).rawScrollTop = this.screen.scrollTop;
		this.updateTransform();
		this.updateBackground();
		this.requestRendering();
		this.screen.updateScrollbars();
	}
}.bind(Palette);

Palette.screenBlur = function (this: typeof Palette, _event: YamiEvent) {
	if (this.dragging) {
		this.pointerup(this.dragging);
	}
}.bind(Palette);
