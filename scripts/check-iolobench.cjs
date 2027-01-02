const { execFileSync, spawnSync } = require('node:child_process')
const { mkdtempSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const {features, groups} = require('./smoke/cases.cjs')

function scopesFor(file) {
	if (file.endsWith('.md') || file === 'scripts/check-docs.cjs') return ['docs']
	if (file === 'js/animations/animation_transform.js') return ['full']
	if (file.startsWith('js/animations/') || file === 'js/preview/opacity.js') return ['animation']
	if (/^js\/(modeling\/transform[./]|uv\/)/.test(file)) return ['transform']
	if (['js/interface/form.ts', 'js/modeling/mesh/add_mesh.ts', 'css/dialogs.css'].includes(file)) return ['forms']
	if (file === 'js/interface/shared_actions.ts') return ['keyboard']
	const smoke = /^scripts\/smoke\/([^/]+)\.cjs$/.exec(file)
	return features.get(smoke?.[1])?.scopes ?? ['full']
}

function select(args, files) {
	const explicit = args.filter(arg => arg !== '--explain')
	const byCase = explicit[0] === '--case'
	const valid = byCase ? [...features.keys()] : ['full', 'docs', ...Object.keys(groups)]
	const names = byCase ? explicit.slice(1) : explicit
	if ((byCase && !names.length) || names.some(name => !valid.includes(name))) {
		throw Error('Available ' + (byCase ? 'cases' : 'scopes') + ': ' + valid.join(', '))
	}
	const scopes = new Set(explicit.length ? (byCase ? [] : names) : files.flatMap(scopesFor))
	const full = scopes.has('full')
	const selected = byCase ? names : [...scopes].flatMap(scope => groups[scope] ?? [])
	const cases = full ? [...features.keys()] : [...new Set(selected)]
	return {scopes, full, cases}
}

function changes() {
	const result = execFileSync('git', ['status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all'],
		{ encoding: 'utf8', env: {...process.env, GIT_OPTIONAL_LOCKS: '0'} })
	return result.split('\0').filter(Boolean).map(line => line.slice(3))
}

function run(label, command, args, retry) {
	const start = Date.now()
	const result = spawnSync(command, args, {encoding: 'utf8', maxBuffer: 16 * 1024 * 1024})
	if (result.status !== 0 || result.error) {
		const log = join(mkdtempSync(join(tmpdir(), 'iolobench-check-')), 'output.log')
		const output = [result.stdout, result.stderr, result.error, result.signal].filter(Boolean).join('\n').trim()
		writeFileSync(log, output)
		require('./retention.cjs').cleanup()
		console.error('FAIL', label, log)
		console.error(output.split('\n').slice(-24).join('\n').slice(-4000))
		const failures = [...output.matchAll(/^FAIL ([\w-]+)/gm)].map(match => match[1]).filter(name => features.has(name))
		console.error('Retry: npm run check' + (failures.length ? ' -- --case ' + failures.join(' ') : retry))
		process.exit(1)
	}
	console.log('PASS', label, ((Date.now() - start) / 1000).toFixed(1) + 's')
}

function main(args) {
	const explain = args.includes('--explain')
	const explicit = args.filter(arg => arg !== '--explain')
	const files = explain || !explicit.length ? changes() : []
	const {scopes, full, cases} = select(args, files)
	if (explain) {
		for (const file of files) {
			const reason = scopesFor(file).join(', ')
			console.log(file, '→', reason === 'full' ? 'full (shared or unclassified)' : reason)
		}
		console.log(explicit.length ? 'Explicit override:' : 'Automatic:', ...(explicit.length ? explicit : scopes))
	}
	const retry = explicit.length ? ' -- ' + explicit.join(' ') : ''
	function step(label, command, ...params) {
		if (explain) console.log('Would run:', label)
		else run(label, command, params, retry)
	}
	const check = (label, ...params) => step(label, process.execPath, ...params)
	step('whitespace', 'git', 'diff', '--no-ext-diff', '--no-textconv', '--check', 'HEAD')
	check('docs', 'scripts/check-docs.cjs')
	if (full) check('tooling', '--test', 'scripts/tooling.test.cjs')
	if (full || scopes.has('desktop')) check('desktop lifecycle', '--test', 'scripts/mac_lifecycle.test.mjs')
	if (!cases.length) return
	check('types', 'node_modules/typescript/bin/tsc', '--noEmit', '--pretty', 'false')
	if (full) check('web', 'build.js', '--target=web')
	check('electron', 'build.js', '--target=electron')
	check(cases.join(', '), 'scripts/smoke/run.cjs', ...cases)
}

if (require.main === module) {
	try { main(process.argv.slice(2)) } catch (error) {
		console.error(error.message)
		process.exitCode = 1
	}
}
module.exports = {select}
