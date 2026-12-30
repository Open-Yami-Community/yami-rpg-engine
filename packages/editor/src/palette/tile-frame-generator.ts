import { Window } from '@app/tools/window-object.ts';
import { requestFocus } from '@app/directives/focus';
import { getPaletteStore } from '@app/stores/palette';
import type { FrameGeneratorForm } from '@app/stores/palette';

export type { FrameGeneratorForm };

export class FrameGeneratorService {
	get form(): FrameGeneratorForm {
		return getPaletteStore().frameGeneratorForm;
	}

	callback: ((strideX: number, strideY: number, count: number) => void) | null = null;

	initialize(): void {
		this.form.strideX = 0;
		this.form.strideY = 0;
		this.form.count = 1;
	}

	open(callback: (strideX: number, strideY: number, count: number) => void): void {
		this.callback = callback;
		Window.open!('autoTile-generateFrames');
		requestFocus('autoTile-generateFrames-strideX', 'all');
	}

	windowClosed = (_event: Event): void => {
		this.callback = null;
	};

	confirm = (): void => {
		const strideX = this.form.strideX;
		const strideY = this.form.strideY;
		const count = this.form.count;
		if (strideX === 0 && strideY === 0) {
			return requestFocus('autoTile-generateFrames-strideX');
		}
		this.callback!(strideX, strideY, count);
		Window.close!('autoTile-generateFrames');
	};
}

export const FrameGenerator = new FrameGeneratorService();
