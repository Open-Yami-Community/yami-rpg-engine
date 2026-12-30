import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readPluginManifest } from '@open-yami/plugin-cli';
import { packPlugin } from '@open-yami/plugin-cli/package';
import { hashFile, zipFolder } from '../../../scripts/lib/resource-pack.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO_ROOT = path.resolve(ROOT, '../..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const languages = JSON.parse(fs.readFileSync(path.join(ROOT, 'languages.json'), 'utf8')).languages;

const args = process.argv.slice(2);
const langArg = args.find((arg) => arg.startsWith('--lang='));
const lang = langArg ? langArg.split('=')[1] : 'zh-CN';
const watch = args.includes('--watch');
const compile = args.includes('--compile');
const pack = args.includes('--pack');
const target = languages.find((entry) => entry.id === lang);
if (!target) {
	console.error(`unknown language: ${lang}`);
	process.exit(1);
}

function hasTypeScriptSources(directory) {
	for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
		if (entry.name === 'Dist' || entry.name === 'node_modules') continue;
		const target = path.join(directory, entry.name);
		if (entry.isDirectory()) {
			if (hasTypeScriptSources(target)) return true;
		} else if (entry.name.endsWith('.ts')) {
			return true;
		}
	}
	return false;
}

function copyDir(source, destination) {
	if (!fs.existsSync(source)) return;
	fs.mkdirSync(destination, { recursive: true });
	for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
		const from = path.join(source, entry.name);
		const to = path.join(destination, entry.name);
		if (entry.isDirectory()) copyDir(from, to);
		else if (entry.isFile()) fs.copyFileSync(from, to);
	}
}

function parameterDefault(parameter) {
	if (!parameter || typeof parameter !== 'object') return '';
	if (parameter.value !== undefined) return parameter.value;
	if (parameter.default !== undefined) return parameter.default;
	switch (parameter.type) {
		case 'boolean':
			return false;
		case 'number':
		case 'variable-number':
			return 0;
		case 'number[]':
		case 'string[]':
		case 'option[]':
		case 'param-list':
		case 'repeatable-group':
			return [];
		case 'color':
			return 'ffffffff';
		case 'option': {
			const first = Array.isArray(parameter.options) ? parameter.options[0] : undefined;
			return first && typeof first === 'object' ? (first.value ?? '') : (first ?? '');
		}
		default:
			return '';
	}
}

function pluginBuiltManifest(pluginDir) {
	const manifestPath = path.join(pluginDir, 'dist', 'manifest.json');
	if (!fs.existsSync(manifestPath)) return null;
	try {
		const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
		if (manifest.manifestVersion !== 3) return null;
		const runtimeEntry = manifest.entries?.runtime;
		if (runtimeEntry) {
			const runtimePath = path.resolve(pluginDir, 'dist', runtimeEntry);
			if (!fs.existsSync(runtimePath)) return null;
		}
		return manifest;
	} catch {
		return null;
	}
}

function ensurePluginBuilt(pluginDir, name) {
	if (pluginBuiltManifest(pluginDir)) return;
	const cli = path.join(REPO_ROOT, 'packages', 'plugin-cli', 'bin', 'ymext.mjs');
	const result = spawnSync(process.execPath, [cli, 'build'], {
		cwd: pluginDir,
		stdio: 'inherit'
	});
	if (result.status !== 0) {
		throw new Error(`template plugin "${name}" build failed`);
	}
}

async function collectTemplatePlugin(extensionsDir, packages, name, templateId, assembleDir) {
	const pluginDir = path.join(REPO_ROOT, 'plugins', name);
	if (!fs.existsSync(pluginDir)) {
		throw new Error(`template plugin "${name}" is missing (${pluginDir})`);
	}
	const sourceManifest = await readPluginManifest(pluginDir);
	if (
		!sourceManifest ||
		typeof sourceManifest !== 'object' ||
		sourceManifest.manifestVersion !== 3
	) {
		throw new Error(`template plugin "${name}" must use unified extension manifest v3`);
	}
	if (!templateId || sourceManifest.template !== templateId) {
		throw new Error(
			`template plugin "${name}" targets "${String(sourceManifest.template)}" instead of "${templateId}"`
		);
	}
	ensurePluginBuilt(pluginDir, name);
	const manifest = pluginBuiltManifest(pluginDir);
	if (!manifest) {
		throw new Error(`template plugin "${name}" has no valid v3 dist manifest`);
	}
	const contributes =
		manifest.contributes && typeof manifest.contributes === 'object'
			? manifest.contributes
			: {};
	const fileName = `${manifest.id}-${manifest.version}.ymext`;
	const outputPath = path.join(extensionsDir, fileName);
	const result = packPlugin({ dir: pluginDir, out: outputPath });
	fs.rmSync(`${outputPath}.json`, { force: true });
	const plugins = {};
	for (const contribution of Array.isArray(contributes['runtime.plugins'])
		? contributes['runtime.plugins']
		: []) {
		if (!contribution || typeof contribution !== 'object') continue;
		if (typeof contribution.id !== 'string' || contribution.id.length === 0) continue;
		const parameters = {};
		for (const parameter of Array.isArray(contribution.parameters)
			? contribution.parameters
			: []) {
			if (!parameter || typeof parameter !== 'object') continue;
			if (typeof parameter.key === 'string' && parameter.key.length > 0) {
				parameters[parameter.key] = parameterDefault(parameter);
			}
		}
		plugins[contribution.id] = {
			enabled: contribution.enabled !== false,
			parameters
		};
	}
	const commands = {};
	const applyCommandState = (entry) => {
		if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string') return;
		commands[entry.id] = {
			enabled: entry.enabled !== false,
			alias: typeof entry.alias === 'string' ? entry.alias : '',
			keywords: typeof entry.keywords === 'string' ? entry.keywords : ''
		};
	};
	for (const point of ['runtime.commands', 'runtime.commandGroups']) {
		for (const entry of Array.isArray(contributes[point]) ? contributes[point] : []) {
			if (point === 'runtime.commandGroups') {
				for (const command of Array.isArray(entry?.commands) ? entry.commands : []) {
					applyCommandState(command);
				}
			} else {
				applyCommandState(entry);
			}
		}
	}
	packages.push({
		id: manifest.id,
		version: manifest.version,
		file: fileName,
		sha256: result.metadata.sha256,
		enabled: true,
		plugins,
		commands
	});
	const assetsTarget = path.join('Assets', 'Extensions', name);
	const assetsDir = path.join(pluginDir, 'assets');
	if (fs.existsSync(assetsDir)) {
		const target = path.join(assembleDir, ...assetsTarget.split('/'));
		fs.mkdirSync(target, { recursive: true });
		for (const entry of fs.readdirSync(assetsDir, { withFileTypes: true })) {
			if (!entry.isFile()) continue;
			fs.copyFileSync(path.join(assetsDir, entry.name), path.join(target, entry.name));
		}
	}
	process.stdout.write(`plugin: ${name} -> ${outputPath}` + '\n');
}

async function assemble() {
	const dist = path.join(ROOT, 'dist');
	if (!fs.existsSync(path.join(dist, 'Script', 'runtime.js'))) {
		throw new Error('template runtime is not built; run "vite build" first');
	}
	const assembleDir = path.join(ROOT, 'out', target.resource);
	fs.rmSync(assembleDir, { recursive: true, force: true });
	copyDir(dist, assembleDir);
	for (const skip of ['index.d.ts', 'index.js']) {
		fs.rmSync(path.join(assembleDir, skip), { force: true });
	}

	const plugins = Array.isArray(pkg.yami?.plugins) ? pkg.yami.plugins : [];
	const templateId = typeof pkg.yami?.template === 'string' ? pkg.yami.template : '';
	const extensionsDir = path.join(assembleDir, 'extensions');
	fs.mkdirSync(extensionsDir, { recursive: true });
	const packages = [];
	await plugins.reduce(async (previous, name) => {
		await previous;
		await collectTemplatePlugin(extensionsDir, packages, name, templateId, assembleDir);
	}, Promise.resolve());
	const languageData = path.join(ROOT, 'languages', target.id, 'Data');
	const readOptionalJson = (name, fallback) => {
		const file = path.join(languageData, name);
		if (!fs.existsSync(file)) return fallback;
		try {
			return JSON.parse(fs.readFileSync(file, 'utf8'));
		} catch {
			return fallback;
		}
	};
	const legacyPlugins = readOptionalJson('plugins.json', []);
	const legacyCommands = readOptionalJson('commands.json', []);
	const commandPackage = new Map();
	for (const pkg of packages) {
		for (const id of Object.keys(pkg.commands)) commandPackage.set(id, pkg);
	}
	for (const legacyPlugin of Array.isArray(legacyPlugins) ? legacyPlugins : []) {
		if (!legacyPlugin || typeof legacyPlugin.id !== 'string') continue;
		for (const pkg of packages) {
			const state = pkg.plugins[legacyPlugin.id];
			if (!state) continue;
			if (legacyPlugin.enabled === false) state.enabled = false;
			if (legacyPlugin.parameters && typeof legacyPlugin.parameters === 'object') {
				state.parameters = { ...state.parameters, ...legacyPlugin.parameters };
			}
		}
	}
	for (const legacyCommand of Array.isArray(legacyCommands) ? legacyCommands : []) {
		if (!legacyCommand || typeof legacyCommand.id !== 'string') continue;
		const pkg = commandPackage.get(legacyCommand.id);
		if (!pkg) continue;
		const state = pkg.commands[legacyCommand.id] ?? {};
		state.enabled = legacyCommand.enabled !== false;
		if (typeof legacyCommand.alias === 'string') state.alias = legacyCommand.alias;
		if (typeof legacyCommand.keywords === 'string') state.keywords = legacyCommand.keywords;
		pkg.commands[legacyCommand.id] = state;
	}
	copyDir(path.join(ROOT, 'languages', target.id), assembleDir);
	const dataDir = path.join(assembleDir, 'Data');
	fs.mkdirSync(dataDir, { recursive: true });
	for (const legacyFile of ['plugins.json', 'commands.json']) {
		fs.rmSync(path.join(dataDir, legacyFile), { force: true });
	}
	const manifestFile = path.join(dataDir, 'manifest.json');
	if (fs.existsSync(manifestFile)) {
		try {
			const manifestData = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
			if (Array.isArray(manifestData.script)) {
				manifestData.script = manifestData.script.filter(
					(entry) => !String(entry?.path ?? '').startsWith('Assets/Extensions/')
				);
			}
			fs.writeFileSync(manifestFile, `${JSON.stringify(manifestData, null, 2)}\n`);
		} catch {
			void 0;
		}
	}
	fs.writeFileSync(
		path.join(dataDir, 'extensions.json'),
		`${JSON.stringify({ schemaVersion: 1, packages }, null, 2)}\n`
	);
	process.stdout.write(`assembled: ${target.resource} -> ${assembleDir}` + '\n');

	if (compile && hasTypeScriptSources(assembleDir)) {
		const require = createRequire(import.meta.url);
		const tsc = require.resolve('typescript/bin/tsc');
		const result = spawnSync(
			process.execPath,
			[tsc, '-p', path.join(assembleDir, 'tsconfig.json')],
			{ stdio: 'inherit', cwd: ROOT }
		);
		if (result.status !== 0) process.exit(result.status ?? 1);
	}
	process.stdout.write(`ready: ${assembleDir}` + '\n');
	if (pack) {
		const zipPath = path.join(ROOT, 'build', `${target.resource}_pack.zip`);
		await zipFolder(assembleDir, zipPath, {
			kind: 'template',
			path: target.resource,
			version: pkg.version,
			minEditorVersion: pkg.yami?.minEditorVersion ?? '',
			projectVersion: pkg.yami?.projectVersion ?? ''
		});
		const hashes = await hashFile(zipPath, ['md5', 'sha1', 'sha256']);
		const entry = {
			path: target.resource,
			realPath: assembleDir,
			version: pkg.version,
			minEditorVersion: pkg.yami?.minEditorVersion ?? '',
			projectVersion: pkg.yami?.projectVersion ?? '',
			...hashes
		};
		fs.writeFileSync(
			path.join(ROOT, 'build', `${target.resource}_pack.json`),
			JSON.stringify(entry, null, 2)
		);
		process.stdout.write(`packed: ${target.resource} v${pkg.version}` + '\n');
	}
}

function runViteBuild() {
	const require = createRequire(import.meta.url);
	const vitePackage = require.resolve('vite/package.json');
	const viteBin = path.join(path.dirname(vitePackage), 'bin', 'vite.js');
	const result = spawnSync(process.execPath, [viteBin, 'build'], { cwd: ROOT, stdio: 'inherit' });
	if (result.status !== 0) process.exit(result.status ?? 1);
}

if (watch) runViteBuild();
await assemble();

if (watch) {
	let timer = null;
	let busy = false;
	const schedule = () => {
		clearTimeout(timer);
		timer = setTimeout(async () => {
			if (busy) return schedule();
			busy = true;
			try {
				runViteBuild();
				await assemble();
			} finally {
				busy = false;
			}
		}, 300);
	};
	const watchDirs = [
		path.join(ROOT, 'src'),
		path.join(ROOT, 'public'),
		path.join(ROOT, 'languages', target.id),
		path.join(REPO_ROOT, 'plugins')
	];
	for (const dir of watchDirs) {
		if (!fs.existsSync(dir)) continue;
		fs.watch(dir, { recursive: true }, schedule);
	}
	fs.watchFile(path.join(ROOT, 'index.html'), schedule);
	process.stdout.write(`watching: ${watchDirs.join(', ')}` + '\n');
}
