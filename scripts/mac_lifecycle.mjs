import { renameSync, statSync, writeFileSync } from 'node:fs';
import { Writable } from 'node:stream';

// Capture requests before importing the desktop entry. Release them only once
// the renderer has installed its normal save/cancel handlers.
export function captureRestarts(app, ipcMain) {
	let pending = false;
	let loaded = false;
	app.on('second-instance', (event, argv, cwd, data) => {
		if (!data?.restart) return;
		if (loaded) app.emit('iolobench-restart');
		else pending = true;
	});
	ipcMain.once('app-loaded', () => {
		loaded = true;
		if (pending) setImmediate(() => app.emit('iolobench-restart'));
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
