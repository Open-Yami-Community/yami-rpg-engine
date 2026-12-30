import '@app/main/register.ts';
import { Editor } from '@app/services/project/editor.ts';
import { initCommandColorBridges, initCommandParseBridges } from '@app/commands/command-object.ts';
import { initUpdater } from '@app/services/updater/register.ts';
import { initEditorService } from '@app/services/project/init.ts';
import { configureFileItemDisplay } from '@app/services/file-system/file-item.ts';
import { request } from '@app/utils/dom';
import { Window } from '@app/tools/window-object.ts';
import { getYamiI18n } from '@app/i18n';
import { GL } from '@app/engine/webgl/webgl-init.ts';
import { installNumpadDeleteAdapter } from '@app/utils/event-accessors';
import { onCustomEvent } from '@app/events/custom-events';

initCommandColorBridges();
initCommandParseBridges();
initUpdater();
initEditorService();
installNumpadDeleteAdapter();

configureFileItemDisplay({
	request,
	localize: (key: string, named?: Record<string, unknown>) =>
		getYamiI18n().global.t(key, named ?? {}),
	confirm: (options, items) => Window.confirm!(options, items),
	maxTexSize: () => GL.maxTexSize
});

(function main() {
	const start = () => {
		Editor.initialize!();
	};
	if (window.__SKIP_AUTO_INIT__) {
		const off = onCustomEvent('vue-app-mounted', () => {
			off();
			start();
		});
		return;
	}
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start, { once: true });
	} else {
		start();
	}
})();
