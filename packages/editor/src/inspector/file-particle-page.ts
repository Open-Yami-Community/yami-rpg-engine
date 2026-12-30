import { Inspector } from '@app/inspector/inspector.ts';

{
	interface FileParticleShape {
		create: (() => { layers: unknown[] }) | null;
	}
	const FileParticle: FileParticleShape = {
		create: null
	};

	FileParticle.create = function () {
		return {
			layers: []
		};
	};

	Inspector.fileParticle = FileParticle;
}
