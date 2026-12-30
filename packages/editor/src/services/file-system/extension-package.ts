import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function projectExtensionsDirectory(root: string): string {
	return path.join(root || '', 'extensions');
}

export function readProjectExtensionFile(root: string, file: string): ArrayBuffer {
	const buffer = fs.readFileSync(path.join(projectExtensionsDirectory(root), file));
	return buffer.buffer.slice(
		buffer.byteOffset,
		buffer.byteOffset + buffer.byteLength
	) as ArrayBuffer;
}

export function projectExtensionFileExists(root: string, file: string): boolean {
	return fs.existsSync(path.join(projectExtensionsDirectory(root), file));
}

export function projectExtensionFilePath(root: string, file: string): string {
	return path.join(projectExtensionsDirectory(root), file);
}

export function sha256Hex(data: Uint8Array | ArrayBuffer): string {
	const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
	return crypto.createHash('sha256').update(bytes).digest('hex');
}

export function copyProjectExtensionFile(source: string, destination: string): void {
	fs.mkdirSync(path.dirname(destination), { recursive: true });
	fs.copyFileSync(source, destination);
}

export function posixDirname(value: string): string {
	return path.posix.dirname(value);
}

export function posixNormalize(value: string): string {
	return path.posix.normalize(value);
}

export function posixJoin(...parts: string[]): string {
	return path.posix.join(...parts);
}
