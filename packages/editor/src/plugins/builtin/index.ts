import type { PluginSource } from '@open-yami/plugin-host';
import { createAiPluginSource } from './ai';

export function getBuiltinPluginSources(): PluginSource[] {
	return [createAiPluginSource()];
}
