import { YamiIpc } from '@app/services/ipc/bridge.ts';
import { getQrCodeBridge, type QrCodeButtonId } from '@app/composables/qr-code-bridge';
import { Window } from '@app/tools/window-object.ts';
import { disable, enable } from '@app/utils/element-utils.ts';
import { Path } from '@app/utils/config';
import { FSP } from '@app/services/file-system/fs-bridge.ts';
import { Log } from '@app/log/log-window.ts';
import { Editor } from '@app/services/project/editor.ts';
import { Deployment, DeploymentForm } from '@app/title/deploy-project-window.ts';

export const WebServer = new (class {
	port = 5959;
	constructor() {}
	/** 按钮来自窗口交出的桥（懒挂载：未挂载时为空，不按 id 去全局注册表找）。 */
	private control(id: QrCodeButtonId): HTMLElement | null {
		return getQrCodeBridge()?.control(id) ?? null;
	}
	private ipIndex = 0;
	private ips: string[] = [];

	startButtonClick() {
		this.start(Path.slash(Editor.config!.project!));
	}

	stopButtonClick() {
		this.stop();
	}

	async updateButtonClick() {
		if (this.ips.length === 0) return;
		this.ipIndex = this.ipIndex >= this.ips.length - 1 ? 0 : this.ipIndex + 1;
		await this.showQrCode();
	}

	private async showQrCode() {
		const url = `http://${this.ips[this.ipIndex]}:${this.port}`;
		this.setContent!(url, (await this.toDataUrl(url)) ?? '');
	}
	get enable() {
		return YamiIpc.sync.getServerState();
	}
	start(path: string) {
		void YamiIpc.invoke.startServer({
			port: this.port,
			path
		});
		// oxlint-disable-next-line unbound-method
		window.addEventListener('beforeunload', this.stop);
		this.load!();
	}
	toDataUrl(url: string) {
		return YamiIpc.invoke.toQrcode(url);
	}
	getIp() {
		return YamiIpc.invoke.getLocalIp();
	}
	stop() {
		if (!this.enable) return;
		void YamiIpc.invoke.stopServer();
		// oxlint-disable-next-line unbound-method
		window.removeEventListener('beforeunload', this.stop);
		this.load!();
	}
	load() {
		if (this.enable) {
			disable(this.control('qr-start-button'));
			enable(this.control('qr-close-button'));
		} else {
			disable(this.control('qr-close-button'));
			enable(this.control('qr-start-button'));
		}
	}
	async open() {
		Window.open!('qr-code');
		this.ips = (await WebServer.getIp()) as string[];
		this.ipIndex = 0;
		await this.showQrCode();
		this.load!();
	}
	setContent(url: string, img: string) {
		getQrCodeBridge()?.update({ url, img });
	}
	update(projectPath: string) {
		if (!this.enable) return;
		const path = Path.dirname(projectPath);
		const location = Path.join(path, '.preview');
		return FSP.mkdir(path, { recursive: true })
			.then((_done: unknown) => {
				DeploymentForm.platform = 'web';
				return Deployment.copyFilesTo!(location);
			})
			.finally(() => {
				Window.close!('copyProgress');
				if (Deployment.timer) {
					Deployment.timer.remove();
					Deployment.timer = null;
				}
			})
			.then(() => {
				Editor.config!.dialogs!.deploy = Path.slash(Path.resolve(location));
			})
			.catch((error: unknown) => {
				Log.throw!(error);
				Window.confirm!(
					{
						message: 'Failed to deploy project:\n' + (error as Error).message
					},
					[
						{
							label: 'Confirm'
						}
					]
				);
			});
	}
})();
