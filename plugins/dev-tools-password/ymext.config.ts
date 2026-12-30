import type { PluginManifest } from '@open-yami/plugin-sdk';

export default {
	manifestVersion: 3,
	id: 'template-arpg.dev-tools-password',
	template: 'template-arpg',
	displayName: 'Developer Tools Password',
	description: 'Developer Tools Password extension for template-arpg',
	author: '',
	version: '1.0.0',
	engines: {
		editor: '^1.0.0',
		core: '^1.0.0',
		pluginApi: '^2.0.0'
	},
	activationEvents: ['onTemplate:template-arpg'],
	devEntry: './src/index.ts',
	entries: {
		editor: './dist/editor.js',
		runtime: './dist/runtime.js'
	},
	contributes: {
		'runtime.plugins': [
			{
				id: '812784b903077a6a',
				title: 'Developer Tools Startup Password',
				description: 'Enter password to open the developer tools after deployment',
				parameters: [
					{
						key: 'codes',
						type: 'string',
						title: 'Password',
						default: '9527'
					}
				],
				script: 'DevToolsPassword.ts',
				requires: [],
				i18nKey: 'devToolsPassword'
			}
		]
	}
} satisfies PluginManifest;
