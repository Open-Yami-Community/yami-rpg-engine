import { Inspector } from '@app/inspector/inspector.ts';

{
	interface AnimJointLayerShape {
		create: (() => Record<string, unknown>) | null;
		[k: string]: unknown;
	}

	const AnimJointLayer: AnimJointLayerShape = {
		create: null
	};

	AnimJointLayer.create = function (this: typeof AnimJointLayer) {
		return {
			class: 'joint',
			name: 'Joint',
			expanded: true,
			hidden: false,
			locked: false,
			frames: [Inspector.animJointFrame.create()],
			children: []
		};
	};

	Inspector.animJointLayer = AnimJointLayer;
}
