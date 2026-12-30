import { reactive } from 'vue';
import { Window } from '@app/tools/window-object.ts';
import { Editor } from '@app/services/project/editor.ts';

export interface ObjectFolderForm {
	tilemap: string;
	actor: string;
	region: string;
	light: string;
	animation: string;
	particle: string;
	parallax: string;
}

export class ObjectFolderService {
	readonly form = reactive<ObjectFolderForm>({
		tilemap: '',
		actor: '',
		region: '',
		light: '',
		animation: '',
		particle: '',
		parallax: ''
	});

	initialize(): void {}

	open(): void {
		Window.open!('object-folder');
		const data = (Editor.project!.scene as { defaultFolders: Record<string, unknown> })
			.defaultFolders;
		Object.assign(this.form, {
			tilemap: data.tilemap ?? '',
			actor: data.actor ?? '',
			region: data.region ?? '',
			light: data.light ?? '',
			animation: data.animation ?? '',
			particle: data.particle ?? '',
			parallax: data.parallax ?? ''
		} as ObjectFolderForm);
	}

	confirm(): void {
		(Editor.project!.scene as { defaultFolders: Record<string, unknown> }).defaultFolders = {
			tilemap: this.form.tilemap,
			actor: this.form.actor,
			region: this.form.region,
			light: this.form.light,
			animation: this.form.animation,
			particle: this.form.particle,
			parallax: this.form.parallax
		};
		Window.close!('object-folder');
	}
}

export const ObjectFolder = new ObjectFolderService();
