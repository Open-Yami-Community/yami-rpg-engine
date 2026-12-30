import { reactive } from 'vue';

interface PointerObjectWindow {
	readonly classes: Set<string>;
	open: (className: string) => void;
	close: (className: string) => void;
}

const activeClasses = reactive(new Set<string>());

const open = (className: string): void => {
	activeClasses.add(className);
};

const close = (className: string): void => {
	activeClasses.delete(className);
};

export function usePointerObjectWindow(): PointerObjectWindow {
	return {
		get classes() {
			return activeClasses;
		},
		open,
		close
	};
}

export const Cursor: {
	readonly classes: Set<string>;
	open: (className: string) => void;
	close: (className: string) => void;
} = {
	get classes() {
		return activeClasses;
	},
	open,
	close
};
