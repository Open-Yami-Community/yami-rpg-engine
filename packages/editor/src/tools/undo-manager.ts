type ActiveEditorShape = {
	state?: string;
	undo?: ((...args: unknown[]) => unknown) | null;
	redo?: ((...args: unknown[]) => unknown) | null;
	history?: { canUndo(): boolean; canRedo(): boolean } | null;
};

export class UndoManagerService {
	active: ActiveEditorShape | null = null;

	onActiveChange: (() => void) | null = null;

	setActive(editor: ActiveEditorShape | null): void {
		this.active = editor;
		this.onActiveChange?.();
	}

	getActive(): ActiveEditorShape | null {
		return this.active;
	}

	undo(): void {
		this.active?.undo?.();
	}

	redo(): void {
		this.active?.redo?.();
	}

	canUndo(): boolean {
		return this.active?.history?.canUndo() ?? false;
	}

	canRedo(): boolean {
		return this.active?.history?.canRedo() ?? false;
	}
}

export const UndoManager = new UndoManagerService();
