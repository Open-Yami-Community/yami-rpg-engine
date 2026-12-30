import { getSetTileTag } from '@app/composables/tool-window-bridges';
import { Window } from '@app/tools/window-object.ts';
import { requestFocus } from '@app/directives/focus';

export class SetTileTagService {
	callback: ((tag: unknown) => void) | null = null;

	initialize(): void {}

	open(tag: unknown, callback: (tag: unknown) => void): void {
		this.callback = callback;
		Window.open!('setTileTag');
		getSetTileTag()?.setTag(tag);
		requestFocus('setTileTag-tag', 'all');
	}

	windowClosed = (): void => {
		this.callback = null;
	};

	confirm = (): void => {
		this.callback!(getSetTileTag()?.getTag());
		Window.close!('setTileTag');
	};
}

export const SetTileTag = new SetTileTagService();
