/* oxlint-disable eslint/no-await-in-loop -- extension host registration order is significant */
import {
	copyProjectExtensionFile,
	posixDirname,
	posixJoin,
	posixNormalize,
	projectExtensionFileExists,
	projectExtensionFilePath,
	readProjectExtensionFile,
	sha256Hex
} from '@app/services/file-system/extension-package.ts';
import {
	validateManifest,
	type PluginManifest,
	type RuntimeCommandGroupSchema,
	type RuntimeCommandSchema,
	type RuntimePluginSchema,
	type RuntimeScriptSchema,
	type RuntimeSystemSchema
} from '@open-yami/plugin-sdk';
import { Data } from '@app/data/data-object.ts';
import { File } from '@app/file/file-system-core.ts';
import {
	normalizeRuntimePluginValues,
	type RuntimeProjectPluginItem
} from './runtime-plugin-adapter';
import { setProjectRuntimeContributions, type RuntimeContribution } from './runtime-bridge';
import type { PluginHost } from '@open-yami/plugin-host';
import { loadSandboxedPlugin } from './sandbox-host';
import type { InstalledPluginSource } from './installed-plugin-sources';
import { h } from 'vue';
import { renderDetached } from '@app/utils/dom';

export interface ProjectExtensionPluginState {
	enabled?: boolean;
	parameters?: Record<string, unknown>;
}

export interface ProjectExtensionCommandState {
	enabled?: boolean;
	alias?: string;
	keywords?: string;
}

export interface ProjectExtensionPackage {
	id: string;
	version: string;
	file: string;
	sha256?: string;
	enabled?: boolean;
	plugins?: Record<string, ProjectExtensionPluginState>;
	commands?: Record<string, ProjectExtensionCommandState>;
}

export interface ProjectExtensionsFile {
	schemaVersion: number;
	packages: ProjectExtensionPackage[];
}

export interface LoadedProjectExtensionPackage {
	record: ProjectExtensionPackage;
	manifest: PluginManifest;
	files: Record<string, Uint8Array>;
}

export interface ProjectRuntimeContributions {
	plugins: RuntimeContribution<RuntimePluginSchema>[];
	commands: RuntimeContribution<RuntimeCommandSchema>[];
	commandGroups: RuntimeContribution<RuntimeCommandGroupSchema>[];
	scripts: RuntimeContribution<RuntimeScriptSchema>[];
	systems: RuntimeContribution<RuntimeSystemSchema>[];
}

export function emptyProjectExtensions(): ProjectExtensionsFile {
	return { schemaVersion: 1, packages: [] };
}

export function projectExtensionsFile(): ProjectExtensionsFile {
	if (!Data.extensions) Data.extensions = emptyProjectExtensions();
	return Data.extensions as ProjectExtensionsFile;
}

export function saveProjectExtensions(): void {
	const meta = Data.manifest?.project?.extensions;
	if (meta) File.planToSave?.(meta);
}

export function readStoredZip(buffer: ArrayBuffer): Record<string, Uint8Array> {
	const bytes = new Uint8Array(buffer);
	const view = new DataView(buffer);
	let end = -1;
	for (let index = bytes.length - 22; index >= Math.max(0, bytes.length - 65557); index--) {
		if (view.getUint32(index, true) === 0x06054b50) {
			end = index;
			break;
		}
	}
	if (end < 0) throw new Error('invalid zip: missing central directory');
	const count = view.getUint16(end + 10, true);
	let cursor = view.getUint32(end + 16, true);
	const decoder = new TextDecoder();
	const entries: Record<string, Uint8Array> = {};
	for (let index = 0; index < count; index++) {
		if (view.getUint32(cursor, true) !== 0x02014b50) {
			throw new Error('invalid zip: bad central directory entry');
		}
		const method = view.getUint16(cursor + 10, true);
		const compressedSize = view.getUint32(cursor + 20, true);
		const nameLength = view.getUint16(cursor + 28, true);
		const extraLength = view.getUint16(cursor + 30, true);
		const commentLength = view.getUint16(cursor + 32, true);
		const localOffset = view.getUint32(cursor + 42, true);
		const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
		const localNameLength = view.getUint16(localOffset + 26, true);
		const localExtraLength = view.getUint16(localOffset + 28, true);
		const dataStart = localOffset + 30 + localNameLength + localExtraLength;
		if (method !== 0) throw new Error(`unsupported zip compression method ${method}`);
		entries[name] = bytes.slice(dataStart, dataStart + compressedSize);
		cursor += 46 + nameLength + extraLength + commentLength;
	}
	return entries;
}

export function loadProjectExtensionPackages(
	state: ProjectExtensionsFile = projectExtensionsFile()
): { packages: LoadedProjectExtensionPackage[]; diagnostics: string[] } {
	const packages: LoadedProjectExtensionPackage[] = [];
	const diagnostics: string[] = [];
	for (const record of state.packages) {
		try {
			if (!projectExtensionFileExists(File.root, record.file)) {
				throw new Error(`missing package file ${record.file}`);
			}
			const arrayBuffer = readProjectExtensionFile(File.root, record.file);
			const files = readStoredZip(arrayBuffer);
			const manifestBytes = files['manifest.json'];
			if (!manifestBytes) throw new Error('missing manifest.json');
			const manifest = JSON.parse(new TextDecoder().decode(manifestBytes)) as PluginManifest;
			if (manifest.manifestVersion !== 3) throw new Error('unsupported manifestVersion');
			const validation = validateManifest(manifest);
			if (!validation.ok) {
				throw new Error(validation.issues[0]?.message ?? 'invalid manifest');
			}
			if (record.sha256 && sha256Hex(arrayBuffer) !== record.sha256) {
				throw new Error('package sha256 mismatch');
			}
			const integrityBytes = files['integrity.json'];
			if (integrityBytes) {
				const integrity = JSON.parse(new TextDecoder().decode(integrityBytes)) as {
					files?: Record<string, string>;
				};
				for (const [name, expected] of Object.entries(integrity.files ?? {})) {
					if (name === 'integrity.json' || name === 'signature.json') continue;
					const entry = files[name];
					if (!entry) throw new Error(`missing file ${name}`);
					if (sha256Hex(entry) !== expected) throw new Error(`hash mismatch ${name}`);
				}
			}
			packages.push({ record, manifest, files });
		} catch (error) {
			diagnostics.push(
				`${record.id}: ${error instanceof Error ? error.message : String(error)}`
			);
		}
	}
	return { packages, diagnostics };
}

export function collectProjectRuntimeContributions(
	packages: LoadedProjectExtensionPackage[]
): ProjectRuntimeContributions {
	const result: ProjectRuntimeContributions = {
		plugins: [],
		commands: [],
		commandGroups: [],
		scripts: [],
		systems: []
	};
	const annotate = <T extends { id: string; template?: string }>(
		contribution: T,
		pluginId: string,
		template: string | undefined
	): T & { pluginId: string; pluginKind: string; template?: string } => ({
		...contribution,
		pluginId,
		pluginKind: 'extension',
		template: contribution.template ?? template
	});
	for (const loaded of packages) {
		if (loaded.record.enabled === false) continue;
		const { manifest, record } = loaded;
		const contributes = manifest.contributes ?? {};
		const template = manifest.template;
		for (const contribution of contributes['runtime.plugins'] ?? []) {
			if (!contribution?.id) continue;
			const state = record.plugins?.[contribution.id];
			if (state?.enabled === false) continue;
			result.plugins.push(
				annotate(
					{
						...contribution,
						values: normalizeRuntimePluginValues(
							contribution as RuntimePluginSchema,
							state?.parameters
						)
					},
					manifest.id,
					template
				)
			);
		}
		for (const contribution of contributes['runtime.commands'] ?? []) {
			if (!contribution?.id) continue;
			const state = record.commands?.[contribution.id];
			if (state?.enabled === false) continue;
			result.commands.push(
				annotate(
					{
						...contribution,
						pluginId: manifest.id,
						alias: state?.alias ?? contribution.alias,
						keywords: state?.keywords ?? contribution.keywords
					},
					manifest.id,
					template
				)
			);
		}
		for (const group of contributes['runtime.commandGroups'] ?? []) {
			if (!group?.id) continue;
			const groupCommands = Array.isArray(group.commands) ? group.commands : [];
			const activeCommands: RuntimeCommandSchema[] = [];
			for (const command of groupCommands) {
				if (!command?.id) continue;
				const state = record.commands?.[command.id];
				if (state?.enabled === false) continue;
				const annotated = annotate(
					{
						...command,
						pluginId: manifest.id,
						groupId: command.groupId ?? group.id,
						alias: state?.alias ?? command.alias,
						keywords: state?.keywords ?? command.keywords
					},
					manifest.id,
					template
				);
				activeCommands.push(annotated);
				result.commands.push(annotated);
			}
			result.commandGroups.push(
				annotate(
					{
						...group,
						pluginId: manifest.id,
						commands: activeCommands
					},
					manifest.id,
					template
				)
			);
		}
		for (const contribution of contributes['runtime.scripts'] ?? []) {
			if (!contribution?.id) continue;
			result.scripts.push(annotate(contribution, manifest.id, template));
		}
		for (const contribution of contributes['runtime.systems'] ?? []) {
			if (!contribution?.id) continue;
			result.systems.push(annotate(contribution, manifest.id, template));
		}
	}
	return result;
}

export function refreshProjectExtensions(): ProjectExtensionsFile {
	const state = projectExtensionsFile();
	const { packages } = loadProjectExtensionPackages(state);
	setProjectRuntimeContributions(collectProjectRuntimeContributions(packages));
	return state;
}

export function clearProjectExtensions(): void {
	setProjectRuntimeContributions({
		plugins: [],
		commands: [],
		commandGroups: [],
		scripts: [],
		systems: []
	});
}

export function projectExtensionPackageForPlugin(
	pluginId: string | undefined
): ProjectExtensionPackage | undefined {
	if (!pluginId) return undefined;
	return projectExtensionsFile().packages.find((entry) => entry.id === pluginId);
}

export function projectRuntimePluginState(
	plugin: RuntimePluginSchema,
	create = true
): ProjectExtensionPluginState | null {
	const packageRecord = projectExtensionPackageForPlugin(
		typeof plugin.pluginId === 'string' ? plugin.pluginId : undefined
	);
	if (!packageRecord) return null;
	const plugins = (packageRecord.plugins ??= {});
	let state = plugins[plugin.id];
	if (!state && create) {
		state = {
			enabled: plugin.enabled !== false,
			parameters: normalizeRuntimePluginValues(plugin)
		};
		plugins[plugin.id] = state;
	}
	if (state && !state.parameters) state.parameters = normalizeRuntimePluginValues(plugin);
	return state ?? null;
}

export function projectRuntimeCommandState(
	command: { id: string; pluginId?: string },
	create = true
): ProjectExtensionCommandState | null {
	const packageRecord = projectExtensionPackageForPlugin(command.pluginId);
	if (!packageRecord) return null;
	const commands = (packageRecord.commands ??= {});
	let state = commands[command.id];
	if (!state && create) {
		state = { enabled: true, alias: '', keywords: '' };
		commands[command.id] = state;
	}
	return state ?? null;
}

export function syncProjectRuntimePlugins(plugins: RuntimePluginSchema[]): boolean {
	let changed = false;
	for (const plugin of plugins) {
		const packageRecord = projectExtensionPackageForPlugin(
			typeof plugin.pluginId === 'string' ? plugin.pluginId : undefined
		);
		if (!packageRecord) continue;
		const pluginsState = (packageRecord.plugins ??= {});
		let state = pluginsState[plugin.id];
		if (!state) {
			state = {
				enabled: plugin.enabled !== false,
				parameters: normalizeRuntimePluginValues(plugin)
			};
			pluginsState[plugin.id] = state;
			changed = true;
			continue;
		}
		const normalized = normalizeRuntimePluginValues(plugin, state.parameters);
		const before = JSON.stringify(state.parameters ?? {});
		const after = JSON.stringify(normalized);
		if (state.enabled === undefined) {
			state.enabled = plugin.enabled !== false;
			changed = true;
		}
		if (before !== after) {
			state.parameters = normalized;
			changed = true;
		}
	}
	return changed;
}

export function projectPluginItems(): RuntimeProjectPluginItem[] {
	const items: RuntimeProjectPluginItem[] = [];
	for (const packageRecord of projectExtensionsFile().packages) {
		for (const [id, state] of Object.entries(packageRecord.plugins ?? {})) {
			items.push({
				id,
				enabled: state.enabled !== false,
				parameters: state.parameters ?? {}
			});
		}
	}
	return items;
}

const SHARED_MODULE_FILES: Record<string, string> = {
	vue: 'vue',
	pinia: 'pinia',
	'vue-i18n': 'vue-i18n',
	'plugin-sdk': 'plugin-sdk',
	'plugin-sdk-vue': 'plugin-sdk-vue',
	'plugin-host': 'plugin-host',
	'ui-kit': 'ui-kit'
};

function sharedModuleUrl(specifier: string): string | null {
	const name = specifier.replace(/^@open-yami-shared\//, '');
	const file = SHARED_MODULE_FILES[name];
	if (!file) return null;
	const dev = Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);
	const origin = typeof window !== 'undefined' ? (window.location?.origin ?? '') : '';
	return dev
		? `${origin}/src/plugins/shared/${file}.ts`
		: `yami-app://app/assets/shared/${file}.js`;
}

function createProjectModuleUrl(
	files: Record<string, Uint8Array>,
	entry: string,
	cache: Map<string, string>,
	decoder: TextDecoder
): string | null {
	const normalized = entry.replace(/^\.\//, '').replace(/^\/+/, '');
	const cached = cache.get(normalized);
	if (cached) return cached;
	const bytes = files[normalized];
	if (!bytes) return null;
	let code = decoder.decode(bytes);
	const replaceRelative = (
		match: string,
		prefix: string,
		quote: string,
		specifier: string
	): string => {
		const base = posixDirname(normalized);
		const target = posixNormalize(posixJoin(base, specifier));
		const url = createProjectModuleUrl(files, target, cache, decoder);
		return url ? `${prefix}${quote}${url}${quote}` : match;
	};
	code = code.replace(/((?:from\s*|import\s*\(\s*))(['"])(\.\.?\/[^'"]+)\2/g, replaceRelative);
	code = code.replace(
		/((?:from\s*|import\s*\(\s*|import\s+))(['"])(@open-yami-shared\/[^'"]+)\2/g,
		(match, prefix: string, quote: string, specifier: string) => {
			const url = sharedModuleUrl(specifier);
			return url ? `${prefix}${quote}${url}${quote}` : match;
		}
	);
	if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return null;
	const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
	cache.set(normalized, url);
	return url;
}

const projectStyleElements = new Map<string, HTMLElement>();

function removeProjectStyle(pluginId: string): void {
	const element = projectStyleElements.get(pluginId);
	element?.remove();
	projectStyleElements.delete(pluginId);
}

function injectProjectStyle(pluginId: string, href: string): void {
	if (typeof document === 'undefined' || !document.head) return;
	removeProjectStyle(pluginId);
	const link = renderDetached(
		h('link', {
			rel: 'stylesheet',
			href,
			'data-yami-project-style': pluginId
		})
	);
	document.head.appendChild(link);
	projectStyleElements.set(pluginId, link);
}

export function projectExtensionPluginSources(): InstalledPluginSource[] {
	const state = projectExtensionsFile();
	const { packages } = loadProjectExtensionPackages(state);
	const decoder = new TextDecoder();
	const sources: InstalledPluginSource[] = [];
	for (const loaded of packages) {
		const { record, manifest, files } = loaded;
		const cache = new Map<string, string>();
		const editorEntry = manifest.entries?.editor;
		const entryPath = editorEntry?.replace(/^\.\//, '');
		const entryUrl = entryPath
			? (createProjectModuleUrl(files, entryPath, cache, decoder) ?? undefined)
			: undefined;
		const styleEntry = manifest.entries?.style?.replace(/^\.\//, '');
		let styleUrl: string | undefined;
		if (
			styleEntry &&
			files[styleEntry] &&
			typeof URL !== 'undefined' &&
			typeof URL.createObjectURL === 'function'
		) {
			styleUrl = URL.createObjectURL(
				new Blob([decoder.decode(files[styleEntry])], { type: 'text/css' })
			);
		}
		sources.push({
			id: manifest.id ?? record.id,
			version: manifest.version ?? record.version,
			manifest,
			entryUrl,
			styleUrl,
			dir: record.file
		});
	}
	return sources;
}

const registeredProjectPluginIds = new Set<string>();

export async function syncProjectExtensionHostPlugins(host: PluginHost): Promise<void> {
	const state = projectExtensionsFile();
	const sources = projectExtensionPluginSources();
	const nextIds = new Set(sources.map((source) => source.id));
	for (const pluginId of Array.from(registeredProjectPluginIds)) {
		if (nextIds.has(pluginId)) continue;
		const existing = host.get(pluginId);
		if (existing && existing.source.startsWith('project:')) {
			await host.uninstall(pluginId, { force: true }).catch(() => undefined);
		}
		removeProjectStyle(pluginId);
		registeredProjectPluginIds.delete(pluginId);
	}
	for (const source of sources) {
		const record = state.packages.find((entry) => entry.id === source.id);
		const sourceTag = `project:${record?.file ?? source.dir}`;
		const existing = host.get(source.id);
		if (existing) {
			if (existing.source === sourceTag) continue;
			if (existing.builtin) continue;
			await host.uninstall(source.id, { force: true }).catch(() => undefined);
		}
		try {
			await host.addSource({
				manifest: source.manifest,
				builtin: false,
				source: sourceTag,
				load: source.entryUrl ? () => loadSandboxedPlugin(source) : undefined,
				enabled: record?.enabled !== false
			});
			if (source.styleUrl) injectProjectStyle(source.id, source.styleUrl);
			registeredProjectPluginIds.add(source.id);
			if (
				record?.enabled !== false &&
				source.manifest.activationEvents?.some(
					(event) =>
						event === 'onStartup' ||
						event === 'onTemplate:' + (source.manifest.template ?? '')
				)
			) {
				void host.activate(source.id).catch(() => undefined);
			}
		} catch (error) {
			console.warn(`[yami] failed to register project extension "${source.id}":`, error);
		}
	}
}

export async function clearProjectExtensionHostPlugins(host: PluginHost): Promise<void> {
	for (const pluginId of Array.from(registeredProjectPluginIds)) {
		const existing = host.get(pluginId);
		if (existing && existing.source.startsWith('project:')) {
			await host.uninstall(pluginId, { force: true }).catch(() => undefined);
		}
		removeProjectStyle(pluginId);
	}
	registeredProjectPluginIds.clear();
}

export function setProjectExtensionPackageEnabled(pluginId: string, enabled: boolean): void {
	const record = projectExtensionsFile().packages.find((entry) => entry.id === pluginId);
	if (!record) return;
	record.enabled = enabled;
	saveProjectExtensions();
}

export function copyProjectExtensionPackages(
	destination: string,
	state: ProjectExtensionsFile = projectExtensionsFile()
): string[] {
	const copied: string[] = [];
	for (const record of state.packages) {
		if (record.enabled === false) continue;
		if (!projectExtensionFileExists(File.root, record.file)) continue;
		const source = projectExtensionFilePath(File.root, record.file);
		copyProjectExtensionFile(source, `${destination}/${record.file}`);
		copied.push(record.file);
	}
	return copied;
}
