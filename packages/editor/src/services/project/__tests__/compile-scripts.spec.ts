import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	scripts: [] as Array<{ path: string }>,
	files: new Map<string, string>(),
	root: '/mock/project',
	logPrint: vi.fn()
}));

vi.mock('@app/data/data-object.ts', () => ({
	Data: {
		get manifest() {
			return { script: mocks.scripts };
		}
	}
}));

vi.mock('@app/file/file-system-core.ts', () => ({
	File: {
		get root() {
			return mocks.root;
		},
		path: (relativePath: string) => `${mocks.root}/${relativePath}`
	}
}));

vi.mock('@app/services/file-system/fs-bridge.ts', () => ({
	FS: {
		readFileSync: (filePath: string) => {
			const content = mocks.files.get(filePath);
			if (content === undefined) throw new Error('ENOENT');
			return content;
		},
		existsSync: (filePath: string) => mocks.files.has(filePath)
	}
}));

vi.mock('@app/log/log-window.ts', () => ({
	Log: {
		print: mocks.logPrint
	}
}));

import { compileProjectScripts } from '../compile-scripts.ts';

const tsconfig = '{"compilerOptions":{"outDir":"./Dist"}}';

beforeEach(() => {
	mocks.scripts = [];
	mocks.files.clear();
	mocks.files.set('/mock/project/tsconfig.json', tsconfig);
	mocks.logPrint.mockClear();
	vi.mocked(window.yami!.invoke.compileProject).mockReset();
	vi.mocked(window.yami!.invoke.compileProject).mockResolvedValue({});
});

describe('compileProjectScripts 按需编译工程 TypeScript', () => {
	it('没有 TS 脚本且 yami.js 已存在时跳过编译', async () => {
		mocks.files.set('/mock/project/Script/yami.js', 'var VAR;');
		await compileProjectScripts();
		expect(window.yami!.invoke.compileProject).not.toHaveBeenCalled();
	});

	it('存在 TS 脚本时调用主进程编译', async () => {
		mocks.scripts = [{ path: 'Assets/foo.ts' }];
		mocks.files.set('/mock/project/Assets/foo.ts', 'const a = 1;');
		await compileProjectScripts();
		expect(window.yami!.invoke.compileProject).toHaveBeenCalledWith('/mock/project');
		expect(mocks.logPrint).not.toHaveBeenCalled();
	});

	it('缺少 yami.js 但存在 Script/yami.ts 时触发编译', async () => {
		mocks.files.set('/mock/project/Script/yami.ts', 'enum VAR {}');
		await compileProjectScripts();
		expect(window.yami!.invoke.compileProject).toHaveBeenCalledWith('/mock/project');
	});

	it('没有可编译输入时不调用主进程', async () => {
		await compileProjectScripts();
		expect(window.yami!.invoke.compileProject).not.toHaveBeenCalled();
	});

	it('编译错误写入日志窗口', async () => {
		mocks.files.set('/mock/project/Script/yami.ts', 'enum VAR {}');
		vi.mocked(window.yami!.invoke.compileProject).mockResolvedValue({
			error: 'error TS1005'
		});
		await compileProjectScripts();
		expect(mocks.logPrint).toHaveBeenCalledWith(
			expect.objectContaining({ message: 'error TS1005' })
		);
	});
});
