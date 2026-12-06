import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const electron = require('electron');
let executable = electron;
let tempDirectory;

function cleanup() {
	if (tempDirectory) rmSync(tempDirectory, { recursive: true, force: true });
}

try {
	if (process.platform === 'darwin') {
		// Cmd+Tab reads the bundle icon even when Electron sets a Dock icon at runtime.
		tempDirectory = mkdtempSync(path.join(tmpdir(), 'iolobench-dev-'));
		const sourceBundle = path.resolve(electron, '../../..');
		const bundle = path.join(tempDirectory, 'iolobench.app');
		const contents = path.join(bundle, 'Contents');
		execFileSync('/bin/cp', ['-cR', sourceBundle, bundle]);
		copyFileSync(path.resolve(import.meta.dirname, '../build/icon.icns'), path.join(contents, 'Resources', 'iolobench.icns'));
		const plist = path.join(contents, 'Info.plist');
		for (const [key, value] of Object.entries({
			CFBundleName: 'iolobench',
			CFBundleDisplayName: 'iolobench',
			CFBundleIdentifier: 'local.iolobench.dev',
			CFBundleIconFile: 'iolobench.icns',
		})) {
			execFileSync('/usr/bin/plutil', ['-replace', key, '-string', value, plist]);
		}
		execFileSync('/usr/bin/codesign', ['--force', '--deep', '--sign', '-', bundle]);
		executable = path.join(contents, 'MacOS', path.basename(electron));
	}

	const child = spawn(executable, ['.', ...process.argv.slice(2)], { stdio: 'inherit' });
	for (const signal of ['SIGINT', 'SIGTERM', 'SIGUSR2']) {
		process.on(signal, () => child.kill(signal));
	}
	child.on('error', error => console.error(error));
	child.on('close', code => {
		cleanup();
		process.exitCode = code ?? 1;
	});
} catch (error) {
	cleanup();
	throw error;
}
