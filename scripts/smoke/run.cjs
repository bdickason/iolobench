const { spawnSync } = require('node:child_process')
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const electron = require('electron')

const cases = [...require('./cases.cjs').features.keys()]
const selected = process.argv.slice(2)
if (selected.some((name) => !cases.includes(name))) {
	console.error('Available smoke tests:', cases.join(', '))
	process.exit(1)
}

require('../retention.cjs').cleanup()
// Start each renderer with clean settings. Remove its profile after Electron exits.
for (const name of selected.length ? selected : cases) {
	const profile = mkdtempSync(join(tmpdir(), 'iolobench-smoke-'))
	try {
		writeFileSync(join(profile, '.smoke-owner'), String(process.pid))
		const result = spawnSync(electron, [join(__dirname, 'main.cjs'), name, profile], {
			stdio: 'inherit',
			timeout: 30000,
			killSignal: 'SIGKILL',
		})
		if (result.error) {
			console.error('FAIL', name, result.error.message)
			throw result.error
		}
		if (result.status !== 0) {
			console.error('FAIL', name, result.signal || result.status)
			process.exitCode = 1
		}
	} finally {
		rmSync(profile, { recursive: true, force: true })
	}
}
