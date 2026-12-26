import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, openSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { digest, finishInstall } from './mac_install.mjs';

const require = createRequire(import.meta.url);
const electron = require('electron');
let executable = electron;
let tempDirectory;
const repo = path.resolve(import.meta.dirname, '..');

function prepareMacBundle(bundle) {
	const contents = path.join(bundle, 'Contents');
	execFileSync('/bin/cp', ['-cR', path.resolve(electron, '../../..'), bundle]);
	copyFileSync(path.join(repo, 'build/icon.icns'), path.join(contents, 'Resources', 'iolobench.icns'));
	const plist = path.join(contents, 'Info.plist');
	for (const [key, value] of Object.entries({
		CFBundleName: 'iolobench',
		CFBundleDisplayName: 'iolobench',
		CFBundleIdentifier: 'local.iolobench.dev',
		CFBundleIconFile: 'iolobench.icns',
	})) {
		execFileSync('/usr/bin/plutil', ['-replace', key, '-string', value, plist]);
	}
	return contents;
}

function signMacBundle(bundle) {
	execFileSync('/usr/bin/codesign', ['--force', '--deep', '--sign', '-', bundle]);
}

function installMacBundle() {
	if (process.platform !== 'darwin') throw new Error('The local app bundle requires macOS.');
	const applications = path.join(homedir(), 'Applications');
	const bin = path.join(homedir(), '.local/bin');
	const appPath = path.join(applications, 'iolobench.app');
	const cliPath = path.join(bin, 'iolobench');
	const source = path.join(import.meta.dirname, 'iolobench');
	mkdirSync(applications, { recursive: true });
	mkdirSync(bin, { recursive: true });
	// Hold the kernel lock until the installer process exits, including cleanup.
	const lock = openSync(path.join(applications, '.iolobench-install.lock'), 'a', 0o600);
	execFileSync('/usr/bin/lockf', ['-s', '-t', '0', '3'], { stdio: ['ignore', 'ignore', 'inherit', lock] });
	tempDirectory = mkdtempSync(path.join(applications, '.iolobench-'));
	const bundle = path.join(tempDirectory, 'iolobench.app');
	const contents = prepareMacBundle(bundle);
	const plist = path.join(contents, 'Info.plist');
	// The installed launcher and terminal development app have independent profiles and identities.
	execFileSync('/usr/bin/plutil', ['-replace', 'CFBundleIdentifier', '-string', 'local.iolobench', plist]);
	const type = 'local.iolobench.bbmodel';
	const icon = 'iolobench-project.icns';
	copyFileSync(path.join(repo, 'build', 'bbmodel.icns'), path.join(contents, 'Resources', icon));
	for (const [key, declaration] of Object.entries({
		CFBundleDocumentTypes: [{
			CFBundleTypeName: 'iolobench Project',
			CFBundleTypeRole: 'Editor',
			CFBundleTypeIconFile: icon,
			LSItemContentTypes: [type],
		}],
		UTExportedTypeDeclarations: [{
			UTTypeIdentifier: type,
			UTTypeDescription: 'iolobench Project',
			UTTypeConformsTo: ['public.data', 'public.content'],
			UTTypeIconFile: icon,
			UTTypeTagSpecification: {
				'public.filename-extension': ['bbmodel'],
				'public.mime-type': 'model/vnd.blockbench.bbmodel',
			},
		}],
	})) {
		execFileSync('/usr/bin/plutil', ['-replace', key, '-json', JSON.stringify(declaration), plist]);
	}
	const entry = path.join(contents, 'Resources', 'app');
	mkdirSync(entry);
	writeFileSync(path.join(entry, 'package.json'), JSON.stringify({
		name: 'iolobench',
		main: 'main.mjs',
		repo,
		node: process.execPath,
		cliHash: digest(source),
	}));
	copyFileSync(path.join(import.meta.dirname, 'mac_dev_entry.mjs'), path.join(entry, 'main.mjs'));
	copyFileSync(path.join(import.meta.dirname, 'mac_lifecycle.mjs'), path.join(entry, 'mac_lifecycle.mjs'));
	signMacBundle(bundle);
	finishInstall(source, cliPath, bundle, appPath, repo);
	console.log(`Installed ${appPath} and ${cliPath}`);
	const register = '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister';
	try {
		execFileSync(register, ['-f', appPath]);
	} catch (error) {
		console.warn('Installed, but macOS could not refresh file associations:', error.message);
	}
}

function cleanup() {
	if (tempDirectory) rmSync(tempDirectory, { recursive: true, force: true });
}

try {
	if (process.argv[2] === '--install-macos') {
		installMacBundle();
		cleanup();
		process.exit(0);
	}
	if (process.platform === 'darwin') {
		// Cmd+Tab reads the bundle icon even when Electron sets a Dock icon at runtime.
		tempDirectory = mkdtempSync(path.join(tmpdir(), 'iolobench-dev-'));
		const bundle = path.join(tempDirectory, 'iolobench.app');
		const contents = prepareMacBundle(bundle);
		signMacBundle(bundle);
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
