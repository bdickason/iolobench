const { existsSync, readFileSync, readdirSync } = require('node:fs')
const { dirname, join, resolve } = require('node:path')
const { scripts } = require('../package.json')
const groups = require('./smoke/cases.cjs')
const cases = new Set(Object.values(groups).flat())
const files = ['AGENTS.md', 'IOLOBENCH.md', 'IOLOBENCH_DEVELOPMENT.md', 'docs/fork.md', 'docs/macos.md']
for (const root of ['docs/architecture', 'js']) {
	for (const name of readdirSync(root, {recursive: true})) {
		if (root === 'js' ? name.endsWith('README.md') : name.endsWith('.md')) files.push(join(root, name))
	}
}
function fail(file, message) {
	console.error(file + ': ' + message)
	process.exitCode = 1
}
for (const name of cases) {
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
			const slug = text => text.toLowerCase().trim().replace(/[^\p{L}\p{N}_ -]/gu, '').replace(/ /g, '-')
			if (!headings.some(match => slug(match[1]) === anchor)) fail(file, 'missing heading ' + href)
		}
	}
	for (const [, command, args] of source.matchAll(/\x60npm run ([\w:-]+)([^\x60\n]*)\x60/g)) {
		if (!Object.hasOwn(scripts, command)) fail(file, 'unknown npm script ' + command)
		if (command !== 'smoke:iolobench' && command !== 'check') continue
		for (const name of args.trim().split(/\s+/)) {
			if (!name || name === '--') continue
			if (command === 'smoke:iolobench' && !cases.has(name)) fail(file, 'unknown case ' + name)
			if (command === 'check' && !['full', 'docs', ...Object.keys(groups)].includes(name)) fail(file, 'unknown scope ' + name)
		}
	}
	// Router tables reserve the final column for case names or plain-text manual steps.
	let smokeTable = false
	for (const line of source.split('\n')) {
		if (!line.startsWith('|')) smokeTable = false
		if (/\| Smoke cases?[^|]*\|$/.test(line)) smokeTable = true
		if (!smokeTable) continue
		for (const [, name] of line.split('|').at(-2).matchAll(/\x60([^\x60]+)\x60/g)) {
			if (!cases.has(name)) fail(file, 'unknown case ' + name)
		}
	}
}
if (!process.exitCode) console.log('PASS', files.length, 'documents,', count, 'local links,', cases.size, 'smoke cases')
