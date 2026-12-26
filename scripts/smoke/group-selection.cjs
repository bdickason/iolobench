module.exports = async function ({ createProject, check, near }) {
	createProject()
	const parent = new Group().init()
	const child = new Group().addTo(parent).init()
	const originals = [new Mesh({}).addTo(parent).init(), new Mesh({}).addTo(child).init()]
	await Vue.nextTick()
	const row = group => document.getElementById(group.uuid).querySelector('.outliner_object')
	const click = group => row(group).dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }))
	function selected(group, label) {
		check(Group.first_selected === group && group.matchesSelection(), label + ' subtree')
		check(Project.selected_elements.length === 2 && Mesh.selected.length === 2, label + ' count')
		check(Condition(BarItems.selection_mode.condition), label + ' mesh toolbar')
	}
	click(parent)
	click(parent)
	selected(parent, 'repeat click')

	BarItems.duplicate.trigger()
	const copy = Group.first_selected
	check(copy !== parent && Mesh.all.length === 4, 'duplicate')
	selected(copy, 'duplicate')
	const meshes = Mesh.selected.slice()
	const height = mesh => {
		const ys = Object.values(mesh.vertices).map(v => v[1])
		return Math.max(...ys) - Math.min(...ys)
	}
	const initial = height(originals[0])
	const edit = TransformerModule.modules.edit
	function drag(tool) {
		tool.select()
		const context = {axis: 'y', axis_number: 1, value: 3, direction: 1, has_changed: true, keep_changes: true}
		Transformer.axis = 'Y'
		edit.onStart(context)
		// Resize reads the active pointer event for the Alt modifier.
		window.addEventListener('pointermove', () => edit.onMove(context), {once: true})
		window.dispatchEvent(new PointerEvent('pointermove'))
		edit.onEnd(context)
		Transformer.axis = null
	}
	drag(BarItems.move_tool)
	for (const mesh of meshes) near(mesh.origin[1], 3, 'move copy')
	drag(BarItems.resize_tool)
	for (const mesh of meshes) check(height(mesh) > initial, 'resize copy')
	for (const mesh of originals) {
		near(mesh.origin[1], 0, 'source position')
		near(height(mesh), initial, 'source height')
	}
	Undo.undo()
	for (const mesh of meshes) near(height(mesh), initial, 'undo resize')
	Undo.undo()
	for (const mesh of meshes) near(mesh.origin[1], 0, 'undo move')
	Undo.redo()
	Undo.redo()
	selected(copy, 'redo transforms')
	await Vue.nextTick()
	settings.undo_selections.value = true
	row(copy).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, button: 2 }))
	const item = [...copy.menu.node.children].find(li => li.textContent.includes('Select Group Only'))
	check(item, 'group context menu')
	item.click()
	check(!Outliner.selected.length && !Condition(BarItems.selection_mode.condition), 'group only')
	check(getPivotObjects()[0] === copy && getRotationObjects()[0] === copy, 'pivot and rotation')
	click(copy)
	selected(copy, 'restore descendants')
	Undo.undo()
	check(Group.first_selected === copy && !Outliner.selected.length, 'undo to group only')
	Undo.redo()
	selected(copy, 'redo selection')
	Undo.undo()
	BarItems.duplicate.trigger()
	const duplicate = Group.first_selected.uuid
	check(duplicate !== copy.uuid && Mesh.all.length === 6, 'duplicate from group only')
	selected(Group.first_selected, 'duplicate from group only')
	Undo.undo()
	check(Group.first_selected.uuid === copy.uuid && !Outliner.selected.length, 'undo duplicate to group only')
	Undo.redo()
	check(Group.first_selected.uuid === duplicate, 'redo duplicate target')
	selected(Group.first_selected, 'redo duplicate')
}
