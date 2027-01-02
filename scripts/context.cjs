const {readFileSync, readdirSync} = require('node:fs')
const {join} = require('node:path')
const {features} = require('./smoke/cases.cjs')

const read = path => readFileSync(path, 'utf8')
const slug = text => text.toLowerCase().trim().replace(/[^\p{L}\p{N}_ -]/gu, '').replace(/ /g, '-')
const routers = readdirSync('js', {recursive: true}).filter(path => path.endsWith('README.md')).sort().map(path => join('js', path))

function section(ref) {
	const [file, anchor] = ref.split('#')
	const path = 'docs/architecture/' + file + '.md'
	const body = read(path).split(/^## /m).slice(1).find(part => slug(part.split('\n')[0]) === anchor)
	if (!body) throw Error('Missing section ' + ref)
	return path + '#' + anchor + '\n' + body.slice(body.indexOf('\n')).trim()
}

function smokeRows(file) {
	let table = false
	const rows = []
	for (const line of read(file).split('\n')) {
		if (!line.startsWith('|')) table = false
		if (/\| Smoke cases?[^|]*\|$/.test(line)) table = true
		if (!table) continue
		const cells = line.split('|').slice(1, -1)
		const names = [...cells.pop().matchAll(/`([^`]+)`/g)].map(match => match[1])
		if (names.length) rows.push({names, text: cells.join('→').trim()})
	}
	return rows
}

function lookup(name) {
	if (features.has(name)) return features.get(name)
	const words = name.toLowerCase().split(/[-_ ]/)
	const score = id => words.reduce((sum, word) => sum + (id.includes(word) ? word.length : 0) +
		[...word].filter((_, i) => id.includes(word.slice(i, i+2))).length, 0)
	const suggestions = [...features.keys()].sort((a,b) => score(b) - score(a)).slice(0, 3)
	throw Error('Unknown feature ' + name + '. Try ' + suggestions.join(', ') + ' or npm run context')
}

function context(name, expanded) {
	const feature = lookup(name)
	const rows = routers.flatMap(file => smokeRows(file).filter(row => row.names.includes(name))
		.map(row => file + ' | ' + row.text))
	const score = row => feature.source.some(path => row.includes(path.split('/').pop()))
	rows.sort((a, b) => Number(score(b)) - Number(score(a)))
	const clean = text => text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
	function excerpt(text, limit) {
		if (expanded) return text
		text = clean(text)
		return text.length <= limit ? text : text.slice(0, limit).replace(/\s+\S*$/, '') + '… (--expanded)'
	}
	return [
		name + ' | npm run check -- --case ' + name,
		'Owner: ' + feature.source.join(', '),
		'Integration: ' + feature.integration.join(', '),
		excerpt(rows.join('\n'), 520),
		excerpt(feature.sections.map(section).join('\n\n'), 1500),
	].join('\n')
}

if (require.main === module) {
	const args = process.argv.slice(2)
	const names = args.filter(arg => arg !== '--expanded')
	try {
		if (names.length > 1) throw Error('Usage: npm run context -- [feature] [--expanded]')
		console.log(names.length ? context(names[0], args.includes('--expanded')) : [...features.keys()].sort().join('\n'))
	} catch (error) {
		console.error(error.message)
		process.exitCode = 1
	}
}
module.exports = {routers, section, slug, smokeRows, lookup, context}
