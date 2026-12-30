import { inspectorPageSync } from '@app/composables/inspector-page-sync';
import { Animation } from '@app/animation/animation-window.ts';
import { Inspector } from '@app/inspector/inspector.ts';

{
	interface AnimSoundFrameShape {
		target: Record<string, unknown> | null;
		update: ((frame: Record<string, unknown>, key: string, value: unknown) => void) | null;
		[k: string]: unknown;
	}

	const AnimSoundFrame: AnimSoundFrameShape = {
		motion: null,
		target: null,
		initialize: null,
		create: null,
		open: null,
		close: null,
		write: null,
		update: null
	};

	AnimSoundFrame.initialize = function (this: typeof AnimSoundFrame) {};

	AnimSoundFrame.create = function (this: typeof AnimSoundFrame) {
		return {
			start: 0,
			end: 1,
			sound: '',
			volume: 1
		};
	};

	AnimSoundFrame.open = function (this: typeof AnimSoundFrame, frame: Record<string, unknown>) {
		if (this.target !== frame) {
			this.target = frame;
			this.motion = Animation.motion;
			inspectorPageSync.animSoundFrame.get()?.sync();
		}
	};

	AnimSoundFrame.close = function (this: typeof AnimSoundFrame) {
		if (this.target) {
			Animation.unselectMarquee!(this.target);
			this.target = null;
			this.motion = null;
		}
	};

	AnimSoundFrame.write = function (
		this: typeof AnimSoundFrame,
		_options: Record<string, unknown>
	) {
		inspectorPageSync.animSoundFrame.get()?.sync();
	};

	AnimSoundFrame.update = function (
		this: typeof AnimSoundFrame,
		frame: Record<string, unknown>,
		key: string,
		value: unknown
	) {
		Animation.planToSave!();
		switch (key) {
			case 'sound':
			case 'volume':
				if (frame[key] !== value) {
					frame[key] = value;
				}
				break;
		}
	};

	Inspector.animSoundFrame = AnimSoundFrame;
}
