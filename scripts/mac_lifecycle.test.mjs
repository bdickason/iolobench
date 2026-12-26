import { replacePair } from './mac_install.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { existsSync, readdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { captureProjectOpens, captureRestarts, reportRestart, runtimeLog } from './mac_lifecycle.mjs';

test('delivers startup documents once when the renderer can open them', () => {
	const app = new EventEmitter(), ipc = new EventEmitter();
	const sent = [];
	const sender = { send: (...args) => sent.push(args) };
	captureProjectOpens(app, ipc);
	for (const path of ['a.bbmodel', 'b.bbmodel']) {
		const event = { preventDefault() { this.defaultPrevented = true; } };
		app.emit('open-file', event, path);
		assert.equal(event.defaultPrevented, true);
	}
	assert.deepEqual(sent, []);
	ipc.emit('app-loaded', { sender });
	ipc.emit('app-loaded', { sender });
	assert.deepEqual(sent, [['open-model', 'a.bbmodel'], ['open-model', 'b.bbmodel']]);
	assert.equal(app.listenerCount('open-file'), 0);
});

function fixture(t) {
	const dir = mkdtempSync(join(tmpdir(), 'iolobench-'));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	return dir;
}

test('coalesces build-time requests until app-loaded and never replays on reload', async () => {
	const app = new EventEmitter(), ipc = new EventEmitter();
	captureRestarts(app, ipc);
	const request = restart => app.emit('second-instance', null, [], '/', { restart });
	request(true);
	request(true);
	request(false);
	let count = 0;
	app.on('iolobench-restart', () => count++);
	assert.equal(count, 0);
	ipc.emit('app-loaded');
	await setImmediate();
	assert.equal(count, 1);
	ipc.emit('app-loaded');
	request(false);
	await setImmediate();
	assert.equal(count, 1);
	request(true);
	assert.equal(count, 2);
});

test('fresh install and repeated upgrades leave exactly the latest pair', t => {
	const dir = fixture(t);
	const app = join(dir, 'app'), cli = join(dir, 'cli');
	for (const version of ['one', 'two', 'three']) {
		writeFileSync(app + '.new', version);
		writeFileSync(cli + '.new', 'launcher ' + version);
		replacePair(app + '.new', app, cli + '.new', cli, path => assert.equal(readFileSync(path, 'utf8'), version));
		assert.equal(readFileSync(cli, 'utf8'), 'launcher ' + version);
		assert.equal(existsSync(join(dir, '.iolobench-previous.app')), false);
	}
});

for (const failure of ['bundle', 'verification', 'launcher']) {
	test('restores both files after failed ' + failure, t => {
		const dir = fixture(t);
		const app = join(dir, 'app'), cli = join(dir, 'cli');
		writeFileSync(app, 'old app');
		writeFileSync(cli, 'old launcher');
		if (failure !== 'bundle') writeFileSync(app + '.new', 'new app');
		if (failure !== 'launcher') writeFileSync(cli + '.new', 'new launcher');
		assert.throws(() => replacePair(app + '.new', app, cli + '.new', cli, () => {
			if (failure === 'verification') throw Error('bad signature');
		}), failure === 'verification' ? /bad signature/ : { code: 'ENOENT' });
		assert.equal(readFileSync(app, 'utf8'), 'old app');
		assert.equal(readFileSync(cli, 'utf8'), 'old launcher');
		assert.equal(existsSync(join(dir, '.iolobench-previous.app')), false);
	});
}

test('keeps one previous log and continues draining after a write failure', t => {
	const path = join(fixture(t), 'main.log');
	const log = runtimeLog(path, 120);
	for (let i = 0; i < 4; i++) log.write(String(i).repeat(60));
	assert.ok(statSync(path).size <= 120);
	assert.ok(readFileSync(path + '.1', 'utf8').endsWith('2'.repeat(60)));
	assert.ok(readFileSync(path, 'utf8').endsWith('3'.repeat(60)));
	const broken = runtimeLog(join(path, 'missing'));
	assert.equal(broken.write('ignored'), true);
});

test('cancelled requests cannot be acknowledged by a later replacement', async t => {
	const dir = fixture(t);
	const app = new EventEmitter(), ipc = new EventEmitter();
	const report = (id, phase) => reportRestart(dir, id, phase);
	const request = id => {
		writeFileSync(join(dir, id), '');
		app.emit('second-instance', null, [], '/', { restart: true, request: id });
	};
	const phases = id => readFileSync(join(dir, id), 'utf8').trim().split('\n').map(line => line.split(' ')[0]);
	const first = 'restart.11111111', second = 'restart.22222222', third = 'restart.33333333';
	captureRestarts(app, ipc, [], report);
	request(first);
	ipc.emit('app-loaded');
	await setImmediate();
	app.emit('iolobench-restart-status', 'prompt');
	app.emit('iolobench-restart-status', 'cancelled');
	request(second);
	request(third);
	let args;
	app.relaunch = options => { args = options.args; };
	app.emit('iolobench-relaunch');
	assert.deepEqual(args, [second, third].map(id => '--iolobench-request=' + id));
	const replacement = new EventEmitter();
	captureRestarts(new EventEmitter(), replacement, args.map(arg => arg.split('=')[1]), report);
	assert.equal(readFileSync(join(dir, second), 'utf8'), '');
	replacement.emit('app-loaded');
	assert.deepEqual(phases(first), ['prompt', 'cancelled']);
	assert.deepEqual(phases(second), ['ready']);
	assert.deepEqual(phases(third), ['ready']);
	report('restart.expired0', 'ready');
	assert.equal(existsSync(join(dir, 'restart.expired0')), false);
});

test('CLI reports prompt, cancellation, startup failure, timeout and readiness', t => {
	const dir = fixture(t);
	// Replace Launch Services completely. Never route test requests to an installed app.
	const cli = readFileSync(new URL('./iolobench', import.meta.url), 'utf8').replaceAll('/usr/bin/open', 'fake_open');
	const script = `
		fake_open() {
			test "$4" = --iolobench-restart
			test "$5" = "--iolobench-request=\${reply##*/}"
			printf '%s' "$RESULT" > "$reply"
		}
		sleep() { :; }
	` + cli;
	for (const [result, status, pattern] of [
		['prompt 10\ncancelled 10\n', 1, /waiting for a save decision[\s\S]*Restart cancelled/],
		['failed 10\n', 1, /Startup failed/],
		['', 1, /pending or unconfirmed/],
		['prompt 10\nready 20\n', 0, /ready \(20\)/],
	]) {
		const run = spawnSync('/bin/sh', ['-c', script, 'iolobench', 'restart'], {
			env: { HOME: dir, PATH: '/usr/bin:/bin', RESULT: result }, encoding: 'utf8', timeout: 3000,
		});
		assert.equal(run.status, status, run.stderr);
		assert.match(run.stdout + run.stderr, pattern);
		assert.deepEqual(readdirSync(join(dir, 'Library/Logs/iolobench')), []);
	}
});
