import { getSceneShiftBridge } from '@app/composables/scene-shift-bridge';
import { Window } from '@app/tools/window-object.ts';
import { requestFocus } from '@app/directives/focus';

export interface SceneShiftForm {
	x: number;
	y: number;
}

export class SceneShiftService {
	callback: ((x: number, y: number) => void) | null = null;

	initialize(): void {}

	open(callback: ((x: number, y: number) => void) | null): void {
		this.callback = callback;
		Window.openWith!('scene-shift', () => {
			getSceneShiftBridge()?.setForm({ x: 0, y: 0 });
		});
		requestFocus('scene-shift-x', 'all');
	}

	windowClosed = (_event: Event): void => {
		this.callback = null;
	};

	confirm = (): void => {
		const { x, y } = getSceneShiftBridge()?.getForm() ?? ({} as SceneShiftForm);
		if (x === 0 && y === 0) {
			return requestFocus('scene-shift-x');
		}
		this.callback!(x, y);
		Window.close!('scene-shift');
	};
}

export const SceneShift = new SceneShiftService();
