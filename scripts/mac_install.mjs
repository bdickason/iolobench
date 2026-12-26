import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, lstatSync, mkdtempSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

const info = path => lstatSync(path, { throwIfNoEntry: false });
export const digest = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const verify = app => execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', app]);

function inspectApp(app, repo) {
	const file = info(app);
	if (!file) return;
	if (!file.isDirectory() || file.uid !== process.getuid()) throw Error('Unrecognized app: ' + app);
	const contents = join(app, 'Contents');
	const id = execFileSync('/usr/bin/plutil', ['-extract', 'CFBundleIdentifier', 'raw', join(contents, 'Info.plist')], { encoding: 'utf8' }).trim();
	const entry = JSON.parse(readFileSync(join(contents, 'Resources/app/package.json'), 'utf8'));
	if (id !== 'local.iolobench' || entry.name !== 'iolobench' || entry.main !== 'main.mjs' || entry.repo !== repo) {
		throw Error('Another app or checkout owns ' + app);
	}
	verify(app);
	const usage = spawnSync('/usr/sbin/lsof', ['-nP', '-a', '-d', 'txt', '-Fp', join(contents, 'MacOS/Electron')], { encoding: 'utf8' });
	if (usage.stdout) throw Error('Quit iolobench before reinstalling.');
	if (usage.status !== 1 || usage.stderr) throw Error('Could not confirm iolobench is closed: ' + (usage.error || usage.stderr));
	return entry;
}

// The only operation after final verification is a same-directory CLI rename.
// Until that succeeds, the original launcher remains intact.
export function replacePair(bundle, app, stagedCLI, cli, check = verify) {
	const backup = join(dirname(app), '.iolobench-previous.app');
	const upgrading = Boolean(info(app));
	if (info(backup)) throw Error('Previous installation still present: ' + backup);
	if (upgrading) renameSync(app, backup);
	let installed = false;
	try {
		renameSync(bundle, app);
		installed = true;
		check(app);
		renameSync(stagedCLI, cli);
	} catch (error) {
		if (installed) renameSync(app, bundle);
		if (upgrading) renameSync(backup, app);
		throw error;
	}
	if (upgrading) rmSync(backup, { recursive: true });
}

export function finishInstall(source, cli, bundle, app, repo) {
	verify(bundle);
	const backup = join(dirname(app), '.iolobench-previous.app');
	const previous = inspectApp(backup, repo);
	const current = inspectApp(app, repo);
	const file = info(cli);
	if (file && (!file.isFile() || file.uid !== process.getuid() ||
		![digest(source), current?.cliHash, previous?.cliHash].includes(digest(cli)))) {
		throw Error('Refusing to replace an unrelated or modified launcher: ' + cli);
	}
	// A prior process may have exited between the two bundle renames.
	if (previous) {
		if (!current) renameSync(backup, app);
		else rmSync(backup, { recursive: true });
	}
	const stage = mkdtempSync(join(dirname(cli), '.iolobench-'));
	try {
		const stagedCLI = join(stage, 'iolobench');
		copyFileSync(source, stagedCLI);
		chmodSync(stagedCLI, 0o755);
		replacePair(bundle, app, stagedCLI, cli);
	} finally {
		rmSync(stage, { recursive: true, force: true });
	}
}
