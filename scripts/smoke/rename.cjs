module.exports = async function ({ check, createProject, pressKey }) {
	createProject()
	const cube = new Cube().init()
	const group = new Group().init()
	await Vue.nextTick()
	cube.select()
	setActivePanel('preview')
	pressKey(13, 'Enter')
	check(!Blockbench.hasFlag('renaming'), 'Enter outside Outliner')

	for (const node of [cube, group]) {
		const row = document.getElementById(node.uuid).querySelector('.outliner_object')
		row.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
		row.click()
		pressKey(13, 'Enter', { shiftKey: true })
		check(!Blockbench.hasFlag('renaming'), 'Shift+Enter')
		pressKey(13, 'Enter')
		const input = row.querySelector('.cube_name')
		check(document.activeElement === input, 'rename focus for ' + node.type)
		input.value = 'platform'
		input.dispatchEvent(new Event('input', { bubbles: true }))
		pressKey(13, 'Enter')
		check(input.disabled && node.name === 'platform', 'confirm ' + node.type)
		row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
		check(document.activeElement === input, 'double-click ' + node.type)
		pressKey(27, 'Escape')
		check(input.disabled, 'cancel ' + node.type)
	}
	return 'Outliner Enter, confirm, double-click and cancel'
}
