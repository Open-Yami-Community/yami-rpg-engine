import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createStoredZip } from '../../../../plugin-cli/src/package.ts';
import {
	normalizeRuntimePluginValues,
	parameterDefaultValue,
	parameterToFieldDescriptor,
	parameterToRuntimeSchema,
	syncRuntimeProjectPlugins,
	validateRuntimeParameter
} from '@app/plugins/runtime-plugin-adapter';
import { definePlugin, type PluginManifest, type RuntimePluginSchema } from '@open-yami/plugin-sdk';
import { PluginHost } from '@open-yami/plugin-host';
import {
	activeRuntimeCommandGroups,
	activeRuntimeCommands,
	activeRuntimePlugins,
	activeRuntimeScripts,
	attachRuntimeBridge,
	executeRuntimeCommand,
	openRuntimeScripts,
	runtimeRegistryState,
	runtimeScriptFocus,
	runtimeTemplate,
	setRuntimeTemplate
} from '@app/plugins/runtime-bridge';
import {
	buildRuntimeMetaMap,
	lookupRuntimeMeta,
	reconstructRuntimeScript,
	runtimeMetaParameterError
} from '@app/plugins/runtime-meta';
import { buildRuntimePluginPackage } from '@app/plugins/runtime-plugin-package';
import { Data } from '@app/data/data-object.ts';
import { File } from '@app/file/file-system-core.ts';
import {
	clearProjectExtensions,
	projectExtensionsFile,
	projectRuntimePluginState,
	refreshProjectExtensions
} from '@app/plugins/project-extensions';

const templateManifest: PluginManifest = {
	manifestVersion: 3,
	id: 'template-arpg.demo',
	kind: 'command',
	template: 'template-arpg',
	version: '1.0.0',
	engines: { editor: '^1.0.0', core: '^1.0.0', pluginApi: '^2.0.0' },
	entries: { editor: './editor.js', runtime: './runtime.js' },
	contributes: {
		'runtime.plugins': [
			{
				id: 'plugin-runtime',
				title: 'Runtime Plugin',
				parameters: [{ key: 'count', type: 'number', title: 'Count', default: 1 }]
			}
		],
		'runtime.commands': [
			{
				id: 'command-runtime',
				title: 'Runtime Command',
				keywords: 'runtimeCommand',
				parameters: [{ key: 'target', type: 'actor-getter', title: 'Target' }]
			}
		],
		'runtime.commandGroups': [
			{
				id: 'group-runtime',
				title: 'Runtime Command Group',
				description: 'Grouped runtime commands',
				commands: [
					{
						id: 'nested-command',
						title: 'Nested Command',
						parameters: [{ key: 'enabled', type: 'boolean', title: 'Enabled' }]
					}
				]
			}
		],
		'runtime.scripts': [
			{
				id: 'script-runtime',
				title: 'Runtime Script',
				role: 'scene',
				parameters: [{ key: 'speed', type: 'number', title: 'Speed' }]
			}
		]
	}
};

describe('runtime plugin adapter', () => {
	it('maps parameter shapes into runtime parameter schemas and field descriptors', () => {
		const schema = parameterToRuntimeSchema({
			key: 'count',
			type: 'number',
			value: 3,
			alias: 'Count',
			desc: 'How many',
			min: 1,
			max: 9,
			decimals: 0,
			validate: { notEmpty: true, pattern: /^\d+$/ }
		});
		expect(schema).toMatchObject({
			key: 'count',
			type: 'number',
			title: 'Count',
			description: 'How many',
			default: 3,
			minimum: 1,
			maximum: 9,
			decimals: 0,
			required: true,
			pattern: '^\\d+$'
		});
		expect(parameterToFieldDescriptor(schema)).toMatchObject({
			key: 'count',
			kind: 'number',
			title: 'Count',
			minimum: 1,
			maximum: 9
		});
		const select = parameterToFieldDescriptor(
			parameterToRuntimeSchema({
				key: 'mode',
				type: 'option',
				value: 'a',
				options: ['a', 'b']
			})
		);
		expect(select).toMatchObject({
			kind: 'select',
			options: [
				{ label: 'a', value: 'a' },
				{ label: 'b', value: 'b' }
			]
		});
		const custom = parameterToFieldDescriptor(
			parameterToRuntimeSchema({ key: 'target', type: 'variable-getter' })
		);
		expect(custom.kind).toBe('custom');
		expect(custom.fieldType).toBe('variable-getter');
	});
});

describe('runtime parameter lifecycle', () => {
	const pluginSchema: RuntimePluginSchema = {
		id: 'plugin-params',
		parameters: [
			{
				key: 'mode',
				type: 'option',
				options: [
					{ label: 'A', value: 'a' },
					{ label: 'B', value: 'b' }
				],
				default: 'a'
			},
			{ key: 'count', type: 'number', minimum: 1, maximum: 5, default: 2 },
			{ key: 'note', type: 'string', required: true, maxLength: 4 },
			{ key: 'tags', type: 'string[]', default: ['x'] }
		]
	};

	it('derives defaults, descriptors and validation issues from schemas', () => {
		expect(parameterDefaultValue(pluginSchema.parameters![0])).toBe('a');
		expect(parameterDefaultValue(pluginSchema.parameters![3])).toEqual(['x']);
		expect(parameterToFieldDescriptor(pluginSchema.parameters![1])).toMatchObject({
			kind: 'number',
			default: 2,
			minimum: 1,
			maximum: 5
		});
		expect(validateRuntimeParameter(pluginSchema.parameters![0], 'c')).toBe('option');
		expect(validateRuntimeParameter(pluginSchema.parameters![1], 9)).toBe('max');
		expect(validateRuntimeParameter(pluginSchema.parameters![1], 0)).toBe('min');
		expect(validateRuntimeParameter(pluginSchema.parameters![2], '')).toBe('required');
		expect(validateRuntimeParameter(pluginSchema.parameters![2], 'abcde')).toBe('maxLength');
		expect(validateRuntimeParameter(pluginSchema.parameters![3], 'x')).toBe('type');
		expect(validateRuntimeParameter(pluginSchema.parameters![0], 'b')).toBeNull();
	});

	it('normalizes plugin values and syncs project entries without losing valid overrides', () => {
		const values = normalizeRuntimePluginValues(
			{ ...pluginSchema, values: { count: 3 } },
			{ count: 4, mode: 'invalid' }
		);
		expect(values).toEqual({ mode: 'a', count: 4, note: '', tags: ['x'] });
		const items = [{ id: 'plugin-params', parameters: { count: 4, mode: 'invalid' } }];
		expect(syncRuntimeProjectPlugins([pluginSchema], items)).toBe(true);
		expect(items[0]).toMatchObject({
			enabled: true,
			parameters: { mode: 'a', count: 4, note: '', tags: ['x'] }
		});
		expect(syncRuntimeProjectPlugins([pluginSchema], items)).toBe(false);
		const empty: Array<{
			id: string;
			enabled?: boolean;
			parameters?: Record<string, unknown>;
		}> = [];
		expect(syncRuntimeProjectPlugins([{ ...pluginSchema, values: { count: 3 } }], empty)).toBe(
			true
		);
		expect(empty[0].parameters?.count).toBe(3);
	});

	it('reconstructs script parameters and validates meta defaults', async () => {
		const host = new PluginHost({ editorVersion: '1.0.0', coreVersion: '1.0.0' });
		await host.addSource({
			manifest: {
				manifestVersion: 3,
				id: 'script.params',
				kind: 'script',
				template: 'template-arpg',
				version: '1.0.0',
				entries: { runtime: './runtime.js' },
				contributes: {
					'runtime.scripts': [
						{
							id: 'script-params',
							title: 'Param Script',
							role: 'scene',
							parameters: [
								{
									key: 'speed',
									type: 'number',
									title: 'Speed',
									default: 2,
									minimum: 1,
									maximum: 10
								},
								{ key: 'note', type: 'string', title: 'Note', required: true }
							]
						}
					]
				}
			},
			load: () => ({ default: definePlugin({}) })
		});
		attachRuntimeBridge(host);
		setRuntimeTemplate('template-arpg');
		const meta = lookupRuntimeMeta('script-params');
		expect(meta?.parameters.map((parameter) => parameter.value)).toEqual([2, '']);
		expect(meta && runtimeMetaParameterError(meta.parameters[0], 99)).toBe('max');
		expect(meta && runtimeMetaParameterError(meta.parameters[1], '')).toBe('required');
		const script = { id: 'script-params', parameters: { speed: 99, extra: true } };
		expect(reconstructRuntimeScript(script)).toBe(true);
		expect(script.parameters).toEqual({ speed: 99, note: '' });
		expect(reconstructRuntimeScript(script)).toBe(false);
	});
});

describe('template-linked runtime extensions', () => {
	it('registers runtime plugins, commands and scripts by template and filters them reactively', async () => {
		const host = new PluginHost({ editorVersion: '1.0.0', coreVersion: '1.0.0' });
		await host.addSource({
			manifest: templateManifest,
			load: () => ({ default: definePlugin({}) })
		});
		await host.addSource({
			manifest: {
				manifestVersion: 3,
				id: 'other.template',
				template: 'other-template',
				version: '1.0.0',
				entries: { runtime: './runtime.js' },
				contributes: {
					'runtime.commands': [{ id: 'other-command', title: 'Other Command' }]
				}
			},
			load: () => ({ default: definePlugin({}) })
		});
		attachRuntimeBridge(host);
		expect(runtimeRegistryState.commands.map((command) => command.id)).toEqual([
			'command-runtime',
			'other-command',
			'nested-command'
		]);
		expect(runtimeRegistryState.commandGroups.map((group) => group.id)).toEqual([
			'group-runtime'
		]);
		setRuntimeTemplate('');
		expect(activeRuntimeCommands()).toEqual([]);
		setRuntimeTemplate('template-arpg');
		expect(activeRuntimeCommandGroups().map((group) => group.id)).toEqual(['group-runtime']);
		expect(
			activeRuntimeCommands().find((command) => command.id === 'nested-command')?.groupId
		).toBe('group-runtime');
		expect(activeRuntimePlugins().map((plugin) => plugin.id)).toEqual(['plugin-runtime']);
		expect(activeRuntimeCommands().map((command) => command.id)).toEqual([
			'command-runtime',
			'nested-command'
		]);
		expect(activeRuntimeScripts().map((script) => script.id)).toEqual(['script-runtime']);
		expect(activeRuntimeScripts('scene').map((script) => script.id)).toEqual([
			'script-runtime'
		]);
		expect(activeRuntimeScripts('ui')).toEqual([]);
		const meta = buildRuntimeMetaMap();
		expect(meta['command-runtime']?.parameters[0]).toMatchObject({
			key: 'target',
			type: 'actor-getter',
			alias: 'Target'
		});
		expect(lookupRuntimeMeta('plugin-runtime')?.overview.plugin).toBe('Runtime Plugin');
		expect(lookupRuntimeMeta('nested-command')?.parameters[0]).toMatchObject({
			key: 'enabled',
			type: 'boolean'
		});
		expect(runtimeTemplate.value).toBe('template-arpg');
	});

	it('records runtime script focus requests with role and nonce', () => {
		const initialNonce = runtimeScriptFocus.value.nonce;
		openRuntimeScripts('scene');
		expect(runtimeScriptFocus.value).toEqual({
			role: 'scene',
			nonce: initialNonce + 1
		});
		openRuntimeScripts();
		expect(runtimeScriptFocus.value).toEqual({
			role: undefined,
			nonce: initialNonce + 2
		});
	});

	it('exports a versioned runtime extension package', () => {
		const packaged = buildRuntimePluginPackage({
			plugins: [
				{
					id: 'p1',
					title: 'P1',
					template: 'template-arpg',
					parameters: [{ key: 'count', type: 'number', default: 1 }],
					values: { count: 2 }
				}
			],
			projectPlugins: [
				{ id: 'p1', enabled: false, parameters: { count: 4 } },
				{ id: 'p2', parameters: { count: 5 } }
			],
			commands: [{ id: 'c1', title: 'C1', template: 'template-arpg', parameters: [] }],
			commandGroups: [
				{ id: 'g1', title: 'G1', description: 'Group', template: 'template-arpg' }
			],
			scripts: [{ id: 's1', title: 'S1', template: 'template-arpg', role: 'scene' }]
		});
		expect(packaged.schemaVersion).toBe(2);
		expect(packaged.template).toBe('template-arpg');
		expect(packaged.plugins.map((entry) => entry.id)).toEqual(['p1']);
		expect(packaged.plugins[0]).toMatchObject({
			enabled: false,
			values: { count: 4 }
		});
		expect(packaged.commands.map((entry) => entry.id)).toEqual(['c1']);
		expect(packaged.commandGroups).toMatchObject([
			{ id: 'g1', title: 'G1', description: 'Group', template: 'template-arpg' }
		]);
		expect(packaged.scripts.map((entry) => entry.id)).toEqual(['s1']);
	});
	it('loads project extension packages from raw ymxt files and exposes runtime contributions', () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), 'yami-project-extensions-'));
		const originalRoot = File.root;
		const originalExtensions = Data.extensions;
		const originalManifest = Data.manifest;
		const sha256 = (value: Buffer | string) =>
			crypto.createHash('sha256').update(value).digest('hex');
		try {
			const manifest = {
				manifestVersion: 3,
				id: 'acme.project-pkg',
				template: 'template-arpg',
				version: '1.0.0',
				entries: { runtime: './runtime.js' },
				contributes: {
					'runtime.plugins': [
						{
							id: 'package-plugin',
							title: 'Package Plugin',
							parameters: [
								{ key: 'count', type: 'number', title: 'Count', default: 2 }
							]
						}
					],
					'runtime.commands': [
						{
							id: 'package-command',
							title: 'Package Command',
							parameters: [
								{
									key: 'mode',
									type: 'option',
									default: 'a',
									options: [{ label: 'A', value: 'a' }]
								}
							]
						}
					],
					'runtime.scripts': [
						{
							id: 'package-script',
							title: 'Package Script',
							role: 'scene',
							parameters: [
								{ key: 'speed', type: 'number', title: 'Speed', default: 5 }
							]
						}
					]
				}
			};
			const manifestBytes = Buffer.from(JSON.stringify(manifest));
			const runtimeBytes = Buffer.from('export default function activate() {}');
			const integrity = Buffer.from(
				JSON.stringify({
					schemaVersion: 1,
					algorithm: 'sha256',
					files: {
						'manifest.json': sha256(manifestBytes),
						'runtime.js': sha256(runtimeBytes)
					}
				})
			);
			const zip = createStoredZip([
				{ path: 'manifest.json', data: manifestBytes },
				{ path: 'runtime.js', data: runtimeBytes },
				{ path: 'integrity.json', data: integrity }
			]);
			const extensionsDir = path.join(root, 'extensions');
			fs.mkdirSync(extensionsDir, { recursive: true });
			fs.writeFileSync(path.join(extensionsDir, 'acme.project-pkg-1.0.0.ymext'), zip);
			File.root = root;
			Data.extensions = {
				schemaVersion: 1,
				packages: [
					{
						id: 'acme.project-pkg',
						version: '1.0.0',
						file: 'acme.project-pkg-1.0.0.ymext',
						sha256: sha256(zip),
						enabled: true,
						plugins: {
							'package-plugin': { enabled: true, parameters: { count: 4 } }
						},
						commands: {}
					}
				]
			};
			Data.manifest = {
				project: { extensions: {} },
				guidMap: {}
			} as never;
			setRuntimeTemplate('template-arpg');
			refreshProjectExtensions();
			expect(activeRuntimePlugins().map((plugin) => plugin.id)).toContain('package-plugin');
			expect(
				activeRuntimePlugins().find((plugin) => plugin.id === 'package-plugin')?.values
			).toEqual({
				count: 4
			});
			expect(activeRuntimeCommands().map((command) => command.id)).toContain(
				'package-command'
			);
			expect(activeRuntimeScripts('scene').map((script) => script.id)).toContain(
				'package-script'
			);
			expect(lookupRuntimeMeta('package-script')?.parameters[0]?.value).toBe(5);
			const plugin = activeRuntimePlugins().find((entry) => entry.id === 'package-plugin');
			expect(
				plugin && projectRuntimePluginState(plugin as RuntimePluginSchema)?.parameters
			).toEqual({
				count: 4
			});
			expect(projectExtensionsFile().packages).toHaveLength(1);
		} finally {
			clearProjectExtensions();
			File.root = originalRoot;
			Data.extensions = originalExtensions;
			Data.manifest = originalManifest;
			fs.rmSync(root, { recursive: true, force: true });
		}
	});

	it('executes commands declared inside runtime command groups', async () => {
		const host = new PluginHost({ editorVersion: '1.0.0', coreVersion: '1.0.0' });
		await host.addSource({
			manifest: {
				manifestVersion: 3,
				id: 'group.test',
				kind: 'runtime',
				template: 'template-arpg',
				version: '1.0.0'
			},
			load: () => ({
				default: definePlugin({
					activate(ctx) {
						ctx.register('runtime.commandGroups', {
							id: 'group-live',
							title: 'Live Group',
							commands: [
								{
									id: 'grouped-command',
									title: 'Grouped Command',
									run: () => 'grouped'
								}
							]
						});
					}
				})
			})
		});
		attachRuntimeBridge(host);
		setRuntimeTemplate('template-arpg');
		await host.activate('group.test');
		expect(activeRuntimeCommands().map((command) => command.id)).toContain('grouped-command');
		await expect(
			executeRuntimeCommand(host, { id: 'grouped-command', pluginId: 'group.test' })
		).resolves.toBe('grouped');
	});
});
