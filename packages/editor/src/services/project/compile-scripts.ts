import { Data } from '@app/data/data-object.ts';
import { File } from '@app/file/file-system-core.ts';
import { Log } from '@app/log/log-window.ts';
import { FS } from '@app/services/file-system/fs-bridge.ts';
import { YamiIpc } from '@app/services/ipc/bridge.ts';

function hasCompiledYami(): boolean {
	return FS.existsSync(File.path!('Script/yami.js'));
}

function hasTypeScriptScripts(): boolean {
	const scripts = Data.manifest?.script;
	if (!Array.isArray(scripts)) return false;
	return scripts.some(
		(meta) =>
			typeof meta.path === 'string' &&
			/\.ts$/i.test(meta.path) &&
			FS.existsSync(File.path!(meta.path))
	);
}

function needsCompiledYami(): boolean {
	return !hasCompiledYami() && FS.existsSync(File.path!('Script/yami.ts'));
}

export async function compileProjectScripts(): Promise<void> {
	if (!hasTypeScriptScripts() && !needsCompiledYami()) {
		return;
	}
	try {
		const result = await YamiIpc.invoke.compileProject(File.root);
		if (result?.error) {
			Log.print?.({
				type: 'log',
				message: result.error,
				duration: Infinity
			});
		}
	} catch (error) {
		Log.print?.({
			type: 'log',
			message: String(error),
			duration: Infinity
		});
	}
}
