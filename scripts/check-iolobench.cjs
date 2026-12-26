const { execFileSync, spawnSync } = require('node:child_process')
const { mkdtempSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const groups = require('./smoke/cases.cjs')

function scope(file) {
	if (file.endsWith('.md') || file === 'scripts/check-docs.cjs') return 'docs'
	if (file === 'js/animations/animation_transform.js') return 'full'
	if (file.startsWith('js/animations/') || file === 'js/preview/opacity.js') return 'animation'
	if (/^js\/(modeling\/transform[./]|uv\/)/.test(file)) return 'transform'
	if (['js/interface/form.ts', 'js/modeling/mesh/add_mesh.ts', 'css/dialogs.css'].includes(file)) return 'forms'
	if (file === 'js/interface/shared_actions.ts') return 'keyboard'
	for (const [group, names] of Object.entries(groups)) {
		if (names.some(name => file === 'scripts/smoke/' + name + '.cjs')) return group
	}
	return 'full'
}

function changes() {
	const result = execFileSync('git', ['status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all'],
		{ encoding: 'utf8', env: {...process.env, GIT_OPTIONAL_LOCKS: '0'} })
	return result.split('\0').filter(Boolean).map(line => line.slice(3))
}

function run(label, command, args) {
	const start = Date.now()
	const result = spawnSync(command, args, {encoding: 'utf8', maxBuffer: 16 * 1024 * 1024})
	if (result.status !== 0 || result.error) {
		const log = join(mkdtempSync(join(tmpdir(), 'iolobench-check-')), 'output.log')
		const output = [result.stdout, result.stderr, result.error, result.signal].filter(Boolean).join('\n').trim()
		writeFileSync(log, output)
		require('./retention.cjs').cleanup()
		console.error('FAIL', label, log)
		console.error(output.split('\n').slice(-24).join('\n').slice(-4000))
		process.exit(1)
	}
	console.log('PASS', label, ((Date.now() - start) / 1000).toFixed(1) + 's')
}

const requested = process.argv.slice(2)
const valid = ['full', 'docs', ...Object.keys(groups)]
if (requested.some(name => !valid.includes(name))) {
	console.error('Available scopes:', valid.join(', '))
	process.exit(1)
}
const scopes = new Set(requested.length ? requested : changes().map(scope))
run('whitespace', 'git', ['diff', '--no-ext-diff', '--no-textconv', '--check', 'HEAD'])
run('docs', process.execPath, ['scripts/check-docs.cjs'])
if (scopes.has('full') || scopes.has('desktop')) run('desktop lifecycle', process.execPath, ['--test', 'scripts/mac_lifecycle.test.mjs'])
scopes.delete('docs')
if (scopes.size) {
	const full = scopes.has('full')
	const cases = [...new Set((full ? Object.keys(groups) : [...scopes]).flatMap(name => groups[name]))]
	run('types', process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit', '--pretty', 'false'])
	if (full) run('web', process.execPath, ['build.js', '--target=web'])
	run('electron', process.execPath, ['build.js', '--target=electron'])
	run(cases.join(', '), process.execPath, ['scripts/smoke/run.cjs', ...cases])
}
