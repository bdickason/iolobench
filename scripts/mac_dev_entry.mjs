import { app, dialog, ipcMain } from 'electron';
import { runtimeLog, captureRestarts } from './mac_lifecycle.mjs';
import { Console } from 'node:console';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const restart = process.argv.includes('--iolobench-restart');
if (!app.requestSingleInstanceLock({ restart })) {
	app.exit(0);
} else {
	app.commandLine.appendSwitch('iolobench-local-app');
	app.commandLine.appendSwitch('iolobench-queued-restarts');
	captureRestarts(app, ipcMain);
	app.setAppLogsPath();
	const logs = app.getPath('logs');
	const logPath = path.join(logs, 'main.log');
	try {
		const { repo, node } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
		try { mkdirSync(logs, { recursive: true }); } catch (error) { console.error(error); }
		const log = runtimeLog(logPath);
		globalThis.console = new Console(log);
		console.log(`\n${new Date().toISOString()} Starting iolobench (${process.pid}) from ${repo}`);
		await new Promise((resolve, reject) => {
			const build = spawn(node, ['build.js', '--target=electron'], { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] });
			build.stdout.on('data', chunk => console.log('[build %s] %s', build.pid, chunk.toString().trimEnd()));
			build.stderr.on('data', chunk => console.error('[build %s] %s', build.pid, chunk.toString().trimEnd()));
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
