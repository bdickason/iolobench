import { app, dialog } from 'electron';
import { Console } from 'node:console';
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const restart = process.argv.includes('--iolobench-restart');
if (!app.requestSingleInstanceLock({ restart })) {
	app.exit(0);
} else {
	app.commandLine.appendSwitch('iolobench-local-app');
	app.setAppLogsPath();
	const logs = app.getPath('logs');
	const logPath = path.join(logs, 'main.log');
	try {
		const { repo, node } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
		mkdirSync(logs, { recursive: true });
		const log = createWriteStream(logPath, { flags: 'a' });
		globalThis.console = new Console(log);
		console.log(`\n${new Date().toISOString()} Starting iolobench (${process.pid}) from ${repo}`);
		await new Promise((resolve, reject) => {
			const build = spawn(node, ['build.js', '--target=electron'], { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] });
			build.stdout.pipe(log, { end: false });
			build.stderr.pipe(log, { end: false });
			build.once('error', reject);
			build.once('close', code => code === 0 ? resolve() : reject(new Error(`Electron build exited with status ${code}`)));
		});
		await import(pathToFileURL(path.join(repo, 'electron/main.js')).href);
	} catch (error) {
		console.error(error);
		dialog.showErrorBox('iolobench could not start', `${error.message}\n\nLog: ${logPath}`);
		app.exit(1);
	}
}
