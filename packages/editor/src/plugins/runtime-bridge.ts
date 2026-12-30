import { reactive, ref } from 'vue';
import type {
	Disposable,
	RuntimeCommandGroupSchema,
	RuntimeCommandSchema,
	RuntimePluginSchema,
	RuntimeScriptSchema,
	RuntimeSystemSchema
} from '@open-yami/plugin-sdk';
import type { PluginHost } from '@open-yami/plugin-host';

export type RuntimeContribution<T> = T & {
	template?: string;
	pluginKind?: string;
	pluginId?: string;
};

export const runtimeTemplate = ref('');

export const runtimeScriptFocus = ref<{ role?: string; nonce: number }>({ nonce: 0 });

export function openRuntimeScripts(role?: string): void {
	runtimeScriptFocus.value = {
		role: role || undefined,
		nonce: runtimeScriptFocus.value.nonce + 1
	};
}

export const runtimeRegistryState = reactive({
	plugins: [] as RuntimeContribution<RuntimePluginSchema>[],
	commands: [] as RuntimeContribution<RuntimeCommandSchema>[],
	commandGroups: [] as RuntimeContribution<RuntimeCommandGroupSchema>[],
	scripts: [] as RuntimeContribution<RuntimeScriptSchema>[],
	systems: [] as RuntimeContribution<RuntimeSystemSchema>[]
});

const projectRuntimeState = reactive({
	plugins: [] as RuntimeContribution<RuntimePluginSchema>[],
	commands: [] as RuntimeContribution<RuntimeCommandSchema>[],
	commandGroups: [] as RuntimeContribution<RuntimeCommandGroupSchema>[],
	scripts: [] as RuntimeContribution<RuntimeScriptSchema>[],
	systems: [] as RuntimeContribution<RuntimeSystemSchema>[]
});

let subscription: Disposable | null = null;
let rebuildRegistry: (() => void) | null = null;
let attachedHost: PluginHost | null = null;

export function runtimeExtensionSnapshot(pluginId: string | undefined) {
	if (!pluginId || !attachedHost) return null;
	return attachedHost.get(pluginId) ?? null;
}

export function setProjectRuntimeContributions(contributions: {
	plugins: RuntimeContribution<RuntimePluginSchema>[];
	commands: RuntimeContribution<RuntimeCommandSchema>[];
	commandGroups: RuntimeContribution<RuntimeCommandGroupSchema>[];
	scripts: RuntimeContribution<RuntimeScriptSchema>[];
	systems: RuntimeContribution<RuntimeSystemSchema>[];
}): void {
	projectRuntimeState.plugins = [...contributions.plugins];
	projectRuntimeState.commands = [...contributions.commands];
	projectRuntimeState.commandGroups = [...contributions.commandGroups];
	projectRuntimeState.scripts = [...contributions.scripts];
	projectRuntimeState.systems = [...contributions.systems];
	rebuildRegistry?.();
}

function annotate<T extends object>(
	contribution: T,
	pluginId: string,
	host: PluginHost
): T & { template?: string; pluginKind?: string; pluginId: string } {
	const snapshot = host.get(pluginId);
	const own = (contribution as { template?: unknown }).template;
	const template =
		typeof own === 'string' && own.length > 0 ? own : snapshot?.template || undefined;
	return {
		...contribution,
		template,
		pluginKind: snapshot?.kind,
		pluginId
	};
}

function combineById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
	const seen = new Set(primary.map((entry) => entry.id));
	return [...primary, ...secondary.filter((entry) => !seen.has(entry.id))];
}

export function attachRuntimeBridge(host: PluginHost): void {
	const rebuild = (): void => {
		const hostPlugins = host.registry
			.list('runtime.plugins')
			.map((record) =>
				annotate(record.contribution, record.pluginId, host)
			) as RuntimeContribution<RuntimePluginSchema>[];
		runtimeRegistryState.plugins = combineById(hostPlugins, projectRuntimeState.plugins);
		const hostGroups = host.registry.list('runtime.commandGroups').map((record) => {
			const contribution = record.contribution;
			return Object.assign(annotate(contribution, record.pluginId, host), {
				pluginId: contribution.pluginId ?? record.pluginId
			});
		}) as RuntimeContribution<RuntimeCommandGroupSchema>[];
		const commandGroups = combineById(hostGroups, projectRuntimeState.commandGroups);
		runtimeRegistryState.commandGroups = commandGroups;
		const hostCommands = host.registry.list('runtime.commands').map((record) => {
			const contribution = record.contribution;
			return Object.assign(annotate(contribution, record.pluginId, host), {
				pluginId: contribution.pluginId ?? record.pluginId
			});
		}) as RuntimeContribution<RuntimeCommandSchema>[];
		const known = new Set(hostCommands.map((command) => command.id));
		for (const group of hostGroups) {
			if (!Array.isArray(group.commands)) continue;
			for (const command of group.commands) {
				if (!command || typeof command.id !== 'string' || known.has(command.id)) continue;
				known.add(command.id);
				hostCommands.push(
					Object.assign(annotate(command, group.pluginId ?? '', host), {
						pluginId: command.pluginId ?? group.pluginId,
						groupId: command.groupId ?? group.id
					})
				);
			}
		}
		runtimeRegistryState.commands = combineById(hostCommands, projectRuntimeState.commands);
		const hostScripts = host.registry
			.list('runtime.scripts')
			.map((record) =>
				annotate(record.contribution, record.pluginId, host)
			) as RuntimeContribution<RuntimeScriptSchema>[];
		runtimeRegistryState.scripts = combineById(hostScripts, projectRuntimeState.scripts);
		const hostSystems = host.registry
			.list('runtime.systems')
			.map((record) =>
				annotate(record.contribution, record.pluginId, host)
			) as RuntimeContribution<RuntimeSystemSchema>[];
		runtimeRegistryState.systems = combineById(hostSystems, projectRuntimeState.systems);
	};
	attachedHost = host;
	rebuildRegistry = rebuild;
	rebuild();
	subscription?.dispose();
	subscription = host.registry.subscribe(rebuild);
}

export function setRuntimeTemplate(template: string | undefined): void {
	runtimeTemplate.value = typeof template === 'string' ? template : '';
}

export function matchesRuntimeTemplate(entry: { template?: string }): boolean {
	if (!entry.template) return true;
	return entry.template === runtimeTemplate.value;
}

export function activeRuntimePlugins(): RuntimeContribution<RuntimePluginSchema>[] {
	return runtimeRegistryState.plugins.filter(matchesRuntimeTemplate);
}

export function activeRuntimeCommands(): RuntimeContribution<RuntimeCommandSchema>[] {
	return runtimeRegistryState.commands.filter(matchesRuntimeTemplate);
}

export function activeRuntimeCommandGroups(): RuntimeContribution<RuntimeCommandGroupSchema>[] {
	return runtimeRegistryState.commandGroups.filter(matchesRuntimeTemplate);
}

export function activeRuntimeScripts(role?: string): RuntimeContribution<RuntimeScriptSchema>[] {
	return runtimeRegistryState.scripts.filter(
		(entry) => matchesRuntimeTemplate(entry) && (!role || entry.role === role)
	);
}

export function runtimeScriptById(
	id: string
): RuntimeContribution<RuntimeScriptSchema> | undefined {
	return activeRuntimeScripts().find((script) => script.id === id);
}

export function isEditorRuntimeCommand(command: { pluginKind?: string }): boolean {
	return command.pluginKind === 'editor';
}

function findLiveRuntimeCommand(
	host: PluginHost,
	commandId: string
): RuntimeCommandSchema | undefined {
	const direct = host.registry.get('runtime.commands', commandId)?.contribution;
	if (direct) return direct;
	for (const record of host.registry.list('runtime.commandGroups')) {
		const commands = record.contribution.commands;
		if (!Array.isArray(commands)) continue;
		const nested = commands.find((command) => command && command.id === commandId);
		if (nested) return nested;
	}
	return undefined;
}

export async function executeRuntimeCommand(
	host: PluginHost,
	command: RuntimeCommandSchema
): Promise<unknown> {
	let live = findLiveRuntimeCommand(host, command.id);
	if (command.pluginId) {
		await host.activate(command.pluginId);
		live = findLiveRuntimeCommand(host, command.id);
	}
	if (!live?.run) {
		throw new Error(`Runtime command "${command.id}" has no runner`);
	}
	return await live.run({});
}
