// @vitest-environment node
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
	app: { getAppPath: () => process.cwd(), getPath: () => '' }
}));

const { compileProject, compileTscFile, buildTsgoExePath } = await import('../services/tsc.ts');

describe('buildTsgoExePath（原生编译器可执行文件名）', () => {
	it('Windows 追加 .exe 后缀', () => {
		const output = buildTsgoExePath('C:/tools/lib', 'win32');
		expect(output).toBe(`${path.join('C:/tools/lib', 'tsc')}.exe`);
	});

	it('Windows 超长路径转成 \\\\?\\ 前缀', () => {
		const longDir = `C:/${'a'.repeat(260)}`;
		expect(buildTsgoExePath(longDir, 'win32').startsWith('\\\\?\\')).toBe(true);
	});

	it('非 Windows 平台不加后缀', () => {
		const output = buildTsgoExePath('/usr/local/lib', 'linux');
		expect(output).toBe(path.join('/usr/local/lib', 'tsc'));
	});
});

describe('compileTscFile 编译器回退链', () => {
	it('缺少原生 tsgo 平台包时退回进程内转译，而不是返回 error', async () => {
		const result = await compileTscFile('const value: number = 1;');
		expect(result.error).toBeUndefined();
		expect(result.res).toBeTruthy();
	});

	it('退回路径确实产出 ESNext 文本（类型注解被抹掉）', async () => {
		const source = [
			'interface Shape { name: string }',
			'const shape: Shape = { name: "yami" };',
			'export { shape };'
		].join('\n');
		const result = await compileTscFile(source);
		expect(result.error).toBeUndefined();
		const output = result.res ?? '';
		expect(output).not.toContain('interface Shape');
		expect(output).not.toContain(': Shape');
		expect(output).toContain('yami');
	});

	it('语法错误会以 error 形式返回，而不是静默产出半成品', async () => {
		const result = await compileTscFile('const = ;');
		expect(result.res).toBeUndefined();
		expect(result.error).toBeInstanceOf(Error);
	});
});

describe('compileProject 一次性工程编译', () => {
	it('按项目 tsconfig 输出 yami.js', async () => {
		const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'yami-compile-project-'));
		try {
			await fs.mkdir(path.join(dir, 'Script'), { recursive: true });
			await fs.writeFile(
				path.join(dir, 'tsconfig.json'),
				JSON.stringify({
					compilerOptions: {
						target: 'ES2022',
						module: 'ESNext',
						outDir: './Dist',
						rootDir: '.',
						strict: true,
						skipLibCheck: true
					},
					include: ['Script/**/*.ts']
				}),
				'utf8'
			);
			await fs.writeFile(
				path.join(dir, 'Script', 'yami.ts'),
				"enum VAR {\n  Test = 'abc',\n}\n",
				'utf8'
			);
			const result = await compileProject(dir);
			expect(result.error).toBeUndefined();
			const output = await fs.readFile(path.join(dir, 'Dist', 'Script', 'yami.js'), 'utf8');
			expect(output).toContain('var VAR;');
			expect(output).toContain('"abc"');
		} finally {
			await fs.rm(dir, { recursive: true, force: true });
		}
	});
});
