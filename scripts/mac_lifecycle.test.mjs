import { replacePair } from './mac_install.mjs';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { captureRestarts, runtimeLog } from './mac_lifecycle.mjs';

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
