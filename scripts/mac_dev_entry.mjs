import { app, dialog, ipcMain } from 'electron';
import { runtimeLog, reportRestart, captureRestarts, captureProjectOpens } from './mac_lifecycle.mjs';
import { Console } from 'node:console';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const restart = process.argv.includes('--iolobench-restart');
const prefix = '--iolobench-request=';
const requests = process.argv.filter(arg => arg.startsWith(prefix)).map(arg => arg.slice(prefix.length));
if (!app.requestSingleInstanceLock({ restart, request: requests[0] })) {
	app.exit(0);
} else {
	app.commandLine.appendSwitch('iolobench-local-app');
	app.commandLine.appendSwitch('iolobench-queued-restarts');
	captureProjectOpens(app, ipcMain);
	app.setAppLogsPath();
	const logs = app.getPath('logs');
	captureRestarts(app, ipcMain, requests, (id, phase) => reportRestart(logs, id, phase));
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
		app.emit('iolobench-restart-status', 'failed');
		dialog.showErrorBox('iolobench could not start', `${error.message}\n\nLog: ${logPath}`);
		app.exit(1);
	}
}
