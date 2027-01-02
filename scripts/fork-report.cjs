const {execFileSync} = require('node:child_process')
const {readFileSync, lstatSync} = require('node:fs')
const {features} = require('./smoke/cases.cjs')
const {lookup} = require('./context.cjs')

function git(...args) {
	return execFileSync('git', args, {
		encoding: 'utf8', stdio: ['ignore','pipe','pipe'],
		env: {...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_NO_LAZY_FETCH: '1'},
	}).split('\0').filter(Boolean)
}

function delta(revision) {
	let hash
	try {
		hash = git('show', '--no-ext-diff', '--no-textconv', '-s', '--format=%H', '--end-of-options', revision + '^{commit}', '--')[0].trim()
		if (!/^[a-f0-9]{40,64}$/.test(hash)) throw Error('Expected a single commit')
	} catch {
		throw Error('Cannot resolve local commit ' + revision + '. Supply an available commit with --base REV.')
	}
	const diff = ['diff', '--no-ext-diff', '--no-textconv', '--no-renames', '-z']
	const added = new Set(git(...diff, '--diff-filter=A', '--name-only', hash, '--'))
	const entries = new Map()
	for (const record of git(...diff, '--numstat', hash, '--')) {
		const [plus, minus, ...parts] = record.split('\t')
		const path = parts.join('\t')
		entries.set(path, {added: added.has(path), counts: plus === '-' ? 'binary' : '+' + plus + ' -' + minus})
	}
	for (const record of git('status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all')) {
		if (!record.startsWith('?? ')) continue
		const path = record.slice(3)
		const stat = lstatSync(path)
		let counts = 'untracked'
		if (stat.isFile() && stat.size <= 1024 * 1024) {
			const data = readFileSync(path)
			counts = data.includes(0) ? 'binary' : '+' + (data.toString().split('\n').length - Number(!data.length || data.at(-1) === 10)) + ' -0'
		}
		entries.set(path, {added: true, counts})
	}
	return entries
}

function report(entries, filter) {
	if (filter) lookup(filter)
	const owners = new Map()
	for (const [id, feature] of features) {
		for (const path of [...feature.source, ...feature.integration, 'scripts/smoke/' + id + '.cjs']) {
			if (!owners.has(path)) owners.set(path, [])
			owners.get(path).push(id)
		}
	}
	const sections = new Map()
	const checks = new Set()
	for (const [path, {counts, added}] of entries) {
		const ids = owners.get(path) ?? []
		if (filter && !ids.includes(filter)) continue
		const title = ids.length > 1 ? 'Shared integration' : added ? 'Fork additions' :
			ids.length ? 'Modified upstream / ' + ids[0] : 'Unclassified'
		if (!sections.has(title)) sections.set(title, [])
		sections.get(title).push(counts.padStart(12) + '  ' + path + (ids.length && (added || ids.length > 1) ? ' [' + ids.join(', ') + ']' : ''))
		for (const id of ids) checks.add(id)
	}
	const lines = []
	for (const title of [...sections.keys()].sort()) lines.push(title, ...sections.get(title))
	if (!lines.length) return 'No matching changes.'
	if (filter) lines.push('npm run check -- --case ' + filter)
	if (checks.size && !filter) lines.push('Registered cases: npm run check -- --case ' + [...checks].sort().join(' '))
	lines.push('npm run check:full')
	return lines.join('\n')
}

if (require.main === module) {
	try {
		const args = process.argv.slice(2)
		const idx = args.indexOf('--base')
		const base = idx < 0 ? readFileSync('docs/fork.md','utf8').match(/commit `([a-f0-9]+)`/)?.[1] : args.splice(idx, 2)[1]
		if (!base || args.length > 1) throw Error('Usage: npm run fork:report -- [feature] [--base REV]')
		console.log('Compared with ' + base + '\n' + report(delta(base), args[0]))
	} catch (error) {
		console.error(error.message)
		process.exitCode = 1
	}
}
module.exports = {report}
