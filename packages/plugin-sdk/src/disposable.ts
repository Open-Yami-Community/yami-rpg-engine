/**
 * 可释放资源接口，用于插件卸载或作用域清理时回收注册项。
 */
export interface Disposable {
	/**
	 * 释放该资源。实现应保证重复调用是安全的。
	 */
	dispose(): void;
}

/**
 * 无参数清理函数。
 */
export type DisposeFn = () => void;

/**
 * 将清理函数包装成只会执行一次的 `Disposable`。
 * @param fn 清理函数，首次调用 `dispose()` 时执行
 * @returns 幂等的可释放对象
 */
export function toDisposable(fn: DisposeFn): Disposable {
	let disposed = false;
	return {
		dispose() {
			if (disposed) return;
			disposed = true;
			fn();
		}
	};
}

/**
 * 安全执行一个可释放对象或清理函数；内部异常会被捕获并记录到控制台，
 * 避免个别清理失败阻断插件停用流程。
 * @param disposable 可释放对象或清理函数
 */
export function disposeSafely(disposable: Disposable | DisposeFn): void {
	try {
		if (typeof disposable === 'function') disposable();
		else disposable.dispose();
	} catch (error) {
		console.error('[yami] disposable failed:', error);
	}
}

/**
 * 资源作用域：统一收集插件注册得到的 `Disposable`，并在 `dispose()` 时
 * 按注册的逆序释放。作用域释放后再加入的资源会被立即清理。
 *
 * @example
 * ```ts
 * import { Scope } from '@open-yami/plugin-sdk';
 *
 * const scope = new Scope();
 * scope.add(() => console.log('cleanup'));
 * scope.dispose();
 * ```
 */
export class Scope {
	private _disposed = false;
	private readonly disposables: Disposable[] = [];

	/**
	 * 当前作用域是否已经释放。
	 */
	get disposed(): boolean {
		return this._disposed;
	}

	/**
	 * 将一个可释放对象或清理函数加入作用域。
	 * @param value 可释放对象或清理函数
	 * @returns 可用于提前移除的 `Disposable`
	 */
	add<T extends Disposable | DisposeFn>(value: T): Disposable {
		const disposable: Disposable =
			typeof value === 'function' ? toDisposable(value as DisposeFn) : (value as Disposable);
		if (this._disposed) {
			disposeSafely(disposable);
			return disposable;
		}
		this.disposables.push(disposable);
		return disposable;
	}

	/**
	 * 按逆序释放作用域内全部资源。重复调用不会再次触发清理。
	 */
	dispose(): void {
		if (this._disposed) return;
		this._disposed = true;
		for (let index = this.disposables.length - 1; index >= 0; index--) {
			disposeSafely(this.disposables[index]);
		}
		this.disposables.length = 0;
	}
}
