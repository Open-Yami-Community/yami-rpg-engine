import { AudioManager } from './audio-manager.ts';
import { remove } from '@app/utils/array';
import { createAudioElement } from '@app/utils/dom';

interface MultipleAudioElement extends HTMLAudioElement {
	onStop: () => void;
	source: MediaElementAudioSourceNode;
	guid: string;
}

export class MultipleAudioPlayer {
	audioPool: MultipleAudioElement[];
	audios: MultipleAudioElement[];

	constructor() {
		this.audioPool = [];
		this.audios = [];
	}

	getAudio(): MultipleAudioElement {
		let audio = this.audioPool.pop();
		if (audio === undefined) {
			let element!: MultipleAudioElement;
			const onStop = () => {
				if (remove(this.audios, element)) {
					this.audioPool.push(element);
					source.disconnect(AudioManager.context!.destination);
				}
			};
			element = createAudioElement({
				ended: onStop,
				error: onStop
			}) as MultipleAudioElement;
			const source = AudioManager.context!.createMediaElementSource(element);
			element.onStop = onStop;
			element.autoplay = true;
			element.source = source;
			audio = element;
		}
		this.audios.push(audio);
		audio.source.connect(AudioManager.context!.destination);
		return audio;
	}

	getRecentlyAudio(guid: string): MultipleAudioElement | undefined {
		for (const audio of this.audios) {
			if (audio.guid === guid && audio.currentTime < 0.05) {
				return audio;
			}
		}
		return undefined;
	}

	/** 停止播放 */
	stop() {
		const { audios } = this;
		let i = audios.length;
		while (--i >= 0) {
			audios[i].src = '';
			audios[i].onStop();
		}
	}
}
