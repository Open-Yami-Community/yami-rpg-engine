import type { AiContextFile } from './types.ts';
import type { ObjectDragRef } from '@app/services/object-drag.ts';
export {
	OBJECT_DRAG_MIME,
	objectDragRef,
	parseObjectDrag,
	writeObjectDrag
} from '@app/services/object-drag.ts';
export type { ObjectAssetType, ObjectDragRef } from '@app/services/object-drag.ts';

export function resolveObjectContextFiles(refs: ObjectDragRef[]): AiContextFile[] {
	return refs.map((ref) => ({
		key: `object:${ref.assetType}:${ref.assetId ?? ''}:${ref.id}`,
		path: ref.assetPath || ref.kind,
		id: ref.id,
		kind: ref.kind,
		name: ref.name,
		summary: ref.summary
	}));
}
