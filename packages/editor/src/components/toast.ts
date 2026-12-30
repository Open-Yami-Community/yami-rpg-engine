export interface ToastManager {
	show(message: string, type?: string, duration?: number): unknown;
	dismiss(id: number | null | undefined): void;
}

interface PendingToast {
	message: string;
	type: string;
	duration: number;
}

export class ToastService {
	private manager: ToastManager | null = null;
	private pending: PendingToast[] = [];

	register(next: ToastManager | null): void {
		this.manager = next;
		if (!this.manager) return;
		while (this.pending.length > 0) {
			const entry = this.pending.shift()!;
			this.manager.show(entry.message, entry.type, entry.duration);
		}
	}

	show(message: string, type = 'info', duration = 4000): void {
		if (this.manager) {
			this.manager.show(message, type, duration);
			return;
		}
		this.pending.push({ message, type, duration });
	}

	dismiss(id: number | null | undefined): void {
		this.manager?.dismiss(id);
	}

	error(message: string): void {
		this.show(message, 'error');
	}

	info(message: string): void {
		this.show(message, 'info');
	}

	success(message: string): void {
		this.show(message, 'success');
	}
}

export const Toast = new ToastService();

export function registerToastManager(next: ToastManager | null): void {
	Toast.register(next);
}

export const handleToastErrorEvent = ((
	event: Event & { detail: { message?: string } | string }
) => {
	const detail = event.detail;
	if (typeof detail === 'string') {
		Toast.error(detail);
	} else {
		// oxlint-disable-next-line no-base-to-string
		Toast.error(detail.message || String(detail));
	}
}) as EventListener;
