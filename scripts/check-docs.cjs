const { existsSync, readFileSync, readdirSync } = require('node:fs')
const { dirname, join, resolve } = require('node:path')
const { scripts } = require('../package.json')
const {features} = require('./smoke/cases.cjs')
const {routers, section, slug, smokeRows} = require('./context.cjs')
const {select} = require('./check-iolobench.cjs')
const cases = new Set(features.keys())
const files = ['AGENTS.md', 'IOLOBENCH.md', 'IOLOBENCH_DEVELOPMENT.md', 'docs/fork.md', 'docs/macos.md', 'docs/midi-fighter.md']
files.push(...routers, ...readdirSync('docs/architecture').filter(name => name.endsWith('.md')).map(name => join('docs/architecture', name)))
function fail(file, message) {
	console.error(file + ': ' + message)
	process.exitCode = 1
}
const mapped = new Set(smokeRows('docs/fork.md').flatMap(row => row.names))
const routed = new Set(routers.flatMap(file => smokeRows(file).flatMap(row => row.names)))
for (const file of readdirSync('scripts/smoke')) {
	if (file.endsWith('.cjs') && !['cases.cjs', 'helpers.cjs', 'main.cjs', 'run.cjs'].includes(file) && !cases.has(file.slice(0,-4))) {
		fail(file, 'unregistered smoke case')
	}
}
for (const [name, feature] of features) {
	if (!mapped.has(name)) fail('docs/fork.md', 'missing case ' + name)
	if (!routed.has(name)) fail('js routers', 'missing case ' + name)
	for (const path of [...feature.source, ...feature.integration]) {
		if (!existsSync(path)) fail(name, 'missing path ' + path)
	}
	try { feature.sections.forEach(section) } catch (error) { fail(name, error.message) }
	if (!existsSync(join(__dirname, 'smoke', name + '.cjs'))) fail('cases.cjs', 'missing case ' + name)
}
let count = 0
for (const file of files) {
	const source = readFileSync(file, 'utf8')
	for (const [, href] of source.matchAll(/\]\(([^)]+)\)/g)) {
		if (/^[a-z]+:/i.test(href)) continue
		const [path, anchor] = href.split('#')
		const target = path ? resolve(dirname(file), path) : file
		count++
		if (!existsSync(target)) fail(file, 'missing ' + href)
		else if (anchor && target.endsWith('.md')) {
			const headings = [...readFileSync(target, 'utf8').matchAll(/^#+ (.+)$/gm)]
			if (!headings.some(match => slug(match[1]) === anchor)) fail(file, 'missing heading ' + href)
		}
	}
	for (const [, command, args] of source.matchAll(/\x60npm run ([\w:-]+)([^\x60\n]*)\x60/g)) {
		if (!Object.hasOwn(scripts, command)) fail(file, 'unknown npm script ' + command)
		const tokens = args.trim().split(/\s+/).filter(token => token && token !== '--')
		if (command === 'check') {
			try { select(tokens, []) } catch (error) { fail(file, error.message) }
		} else if (['context', 'fork:report', 'smoke:iolobench'].includes(command)) {
			if (command === 'fork:report' && tokens.includes('--base')) tokens.splice(tokens.indexOf('--base'), 2)
			for (const token of tokens) {
				if (command === 'context' && token === '--expanded') continue
				if (!cases.has(token)) fail(file, 'unknown feature or case ' + token)
			}
		}
	}
	for (const {names} of smokeRows(file)) {
		for (const name of names) if (!cases.has(name)) fail(file, 'unknown case ' + name)
	}
}
if (!process.exitCode) console.log('PASS', files.length, 'documents,', count, 'local links,', cases.size, 'smoke cases')
