import { join } from 'node:path';
import { closeSync, constants, openSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { Writable } from 'node:stream';

export function captureProjectOpens(app, ipcMain) {
	const pending = [];
	function queue(event, path) {
		event.preventDefault();
		pending.push(path);
	}
	app.on('open-file', queue);
	ipcMain.once('app-loaded', ({ sender }) => {
		app.off('open-file', queue);
		for (const path of pending) sender.send('open-model', path);
	});
}

// The CLI owns the reply file. Never recreate it after a timeout or follow a link.
export function reportRestart(logs, id, phase) {
	if (!/^restart\.[a-zA-Z0-9]{8}$/.test(id)) return;
	try {
		const fd = openSync(join(logs, id), constants.O_WRONLY | constants.O_APPEND | constants.O_NOFOLLOW);
		try { writeFileSync(fd, phase + ' ' + process.pid + '\n'); }
		finally { closeSync(fd); }
	} catch (error) {
		if (error.code !== 'ENOENT') console.error('Restart notification failed', error);
	}
}

// Cold launches and replacements acknowledge only after the renderer is ready.
// Requests arriving during startup belong to the next launch instead.
export function captureRestarts(app, ipcMain, initial = [], report = () => {}) {
	const requests = new Set();
	let pending = false;
	let loaded = false;
	app.on('second-instance', (event, argv, cwd, data) => {
		if (!data?.restart) return;
		if (data.request) requests.add(data.request);
		if (loaded) app.emit('iolobench-restart');
		else pending = true;
	});
	ipcMain.once('app-loaded', () => {
		loaded = true;
		for (const id of initial) report(id, 'ready');
		if (pending) setImmediate(() => app.emit('iolobench-restart'));
	});
	app.on('iolobench-restart-status', phase => {
		for (const id of requests) report(id, phase);
		if (phase === 'cancelled') requests.clear();
		if (phase === 'failed') for (const id of initial) report(id, phase);
	});
	app.on('iolobench-relaunch', () => {
		app.relaunch({ args: [...requests].map(id => '--iolobench-request=' + id) });
	});
}

export function runtimeLog(path, limit = 2 * 1024 * 1024) {
	let failed = false;
	return new Writable({
		write(chunk, encoding, done) {
			try {
				const prefix = Buffer.from(new Date().toISOString() + ' [main ' + process.pid + '] ');
				const entry = Buffer.concat([prefix, chunk]).subarray(0, limit);
				if ((statSync(path, { throwIfNoEntry: false })?.size ?? 0) + entry.length > limit) {
					renameSync(path, path + '.1');
				}
				writeFileSync(path, entry, { flag: 'a', mode: 0o600 });
				failed = false;
			} catch (error) {
				if (!failed) process.stderr.write('Log unavailable: ' + error.message + '\n');
				failed = true;
			}
			done();
		}
	});
}
