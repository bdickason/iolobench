const test = require('node:test')
const assert = require('node:assert/strict')
const {select} = require('./check-iolobench.cjs')
const {features, groups} = require('./smoke/cases.cjs')
const {context} = require('./context.cjs')
const {report} = require('./fork-report.cjs')

test('automatic routing stays conservative for shared and unknown changes', () => {
	assert.deepEqual(select([], ['docs/fork.md']).cases, [])
	assert.deepEqual(select([], ['js/uv/uv.js']).cases, groups.transform)
	for (const path of ['lang/en.json', 'css/panels.css', 'js/animations/animation_transform.js', 'unknown']) {
		assert.equal(select(['--explain'], [path]).full, true)
	}
	assert.deepEqual(select(['uv'], ['unknown']).cases, ['uv-resize','uv-mesh','uv-orientation','uv-layout'])
})

test('overlapping scopes and explicit cases run once', () => {
	const {cases} = select([], ['scripts/smoke/restart-animation.cjs'])
	assert.ok(cases.includes('cadence') && cases.includes('delete'))
	assert.equal(cases.filter(name => name === 'restart-animation').length, 1)
	assert.deepEqual(select(['transform','uv'], []).cases, groups.transform)
	assert.deepEqual(select(['--case','uv-layout','uv-layout','uv-mesh'], []).cases, ['uv-layout','uv-mesh'])
	assert.equal(select(['full'], []).cases.length, features.size)
})

test('rejects unknown scopes and non-allowlisted cases', () => {
	for (const args of [['unknown'], ['--case'], ['--case','../main'], ['--case','uv'], ['--case','constructor']]) {
		assert.throws(() => select(args, []), /Available/)
	}
})

test('context identifies source, constraints, check and expanded documentation', () => {
	for (const name of features.keys()) {
		const brief = context(name)
		assert.ok(brief.includes('npm run check -- --case ' + name))
		assert.ok(brief.length < 2700, name)
	}
	assert.match(context('uv-orientation'), /orientationMarkers[\s\S]+UVToLocal/)
	assert.match(context('uv-layout', true), /mesh_layout\.js\)/)
	assert.throws(() => context('uv-orient'), /uv-orientation/)
})

test('feature filter keeps shared paths and excludes unrelated changes', () => {
	const changes = new Map(['js/uv/uv.js', 'js/uv/mesh_layout.js', 'js/interface/form.ts', 'unknown'].map(path =>
		[path, {added: path.includes('mesh_layout'), counts: '+2 -0'}]))
	const filtered = report(changes, 'uv-layout')
	assert.match(filtered, /Fork additions[\s\S]*mesh_layout[\s\S]*Shared integration[\s\S]*uv\.js/)
	assert.doesNotMatch(filtered, /form\.ts|unknown/)
	assert.match(report(changes), /Modified upstream \/ forms[\s\S]*Unclassified/)
})
