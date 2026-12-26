import type { LocaleData } from '@app/i18n/convert';
import zhCN from './zh-CN.json';
import enUS from './en-US.json';

export const aiLocaleData: Record<string, LocaleData> = {
	'zh-CN': zhCN as unknown as LocaleData,
	'en-US': enUS as unknown as LocaleData
};
