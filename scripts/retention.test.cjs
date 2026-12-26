const fs = require('node:fs')
const {join} = require('node:path')
const assert = require('node:assert/strict')
const {prune} = require('./retention.cjs')
const root = fs.mkdtempSync(join(require('node:os').tmpdir(), 'retention-test-'))
try {
	for (let i = 0; i < 4; i++) {
		const dir = join(root, 'iolobench-check-00000' + i)
		fs.mkdirSync(dir)
		const file = join(dir, 'output.log')
		fs.writeFileSync(file, '')
		fs.utimesSync(file, i, i)
		if (!i) fs.writeFileSync(join(dir, '.pin'), '')
	}
	const active = join(root, 'iolobench-smoke-123456')
	fs.mkdirSync(active)
	fs.writeFileSync(join(active, '.smoke-owner'), String(process.pid))
	fs.utimesSync(active, 1, 1)
	assert.deepEqual(prune(root), [join(root, 'iolobench-check-000001')])
	assert.deepEqual(prune(root, true), [join(root, 'iolobench-check-000001')])
	assert.deepEqual(prune(root), [])
} finally {
	fs.rmSync(root, {recursive: true})
}
