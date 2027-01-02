module.exports = async function ({createProject, check, near}) {
	createProject()
	const mesh = new Mesh({vertices: {
		a: [-4,4,0], b: [-4,-4,0], c: [4,-4,0], d: [4,4,0], e: [6,0,1]
	}, faces: {
		one: {vertices: ['a','b','c'], uv: {a:[1,1], b:[1,9], c:[9,9]}},
		two: {vertices: ['a','c','d'], uv: {a:[1,1], c:[9,9], d:[9,1]}},
		side: {vertices: ['d','c','e'], uv: {d:[11,9], c:[11,1], e:[15,5]}}
	}}).init()
	// Keep pixel samples clear of the ground grid and tool handles.
	mesh.origin[1] = 3
	mesh.preview_controller.updateTransform(mesh)
	mesh.select()
	BarItems.selection_mode.set('face')
	const selected = mesh.getSelectedFaces(true)
	selected.replace(['one','two','side'])
	updateSelection()
	const panel = UVEditor.vue
	const toggle = BarItems.show_uv_orientation
	const icons = () => document.querySelectorAll('#uv_frame .uv_orientation')
	await Vue.nextTick()
	check(toggle.value && icons().length == 6, 'two selected islands ' + icons().length)
	check(getComputedStyle(icons()[0]).pointerEvents == 'none' && icons()[0].width == 16, 'passive icons')
	const before = Undo.index
	let [top, bottom, right, side] = panel.orientationMarkers()
	check(top.local.y > 3 && bottom.local.y < -3 && right.local.x > 3, 'mapped rectangle')
	check(side.local.y < 0 && side.local.z > 0, 'reversed triangle')
	near(top.local.x, 0, 'center across diagonal')
	check(!Canvas.scene.getObjectById(top.glyph.points.id), 'no model helpers')
	main_preview.loadAnglePreset({position: [0, 0, 40], target: [0, 0, 0], projection: 'perspective'})
	Transformer.visible = false
	settings.background_rendering.value = true
	await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
	check(top.glyph.points.geometry.drawRange.count == 2, 'viewport batch')
	const gl = main_preview.renderer.getContext()
	const pixel = new Uint8Array(4)
	for (let marker of [top, bottom, right]) {
		const p = marker.local.clone().applyMatrix4(mesh.mesh.matrixWorld).project(main_preview.camera)
		gl.readPixels((p.x+1)*gl.drawingBufferWidth/2, (p.y+1)*gl.drawingBufferHeight/2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
		const expected = marker.glyph.points.material.map.image.getContext('2d').getImageData(24,24,1,1).data
		check(expected.every((n,i) => Math.abs(n - pixel[i]) < 4), 'viewport pixel ' + pixel + ' expected ' + expected)
	}
	toggle.trigger()
	await Vue.nextTick()
	check(!icons().length && localStorage.getItem('bar_item_value.show_uv_orientation') == 'false', 'remember toggle')
	toggle.trigger()
	selected.pop()
	updateSelection()
	await Vue.nextTick()
	check(icons().length == 3 && before == Undo.index, 'selection only')
	BarItems.uv_rotate_right.trigger({altKey:true})
	await Vue.nextTick()
	let turned = panel.orientationMarkers()
	check(turned[0].local.x < -3 && turned[2].local.y > 3, 'quarter turn')
	for (let key of selected) for (let uv of Object.values(mesh.faces[key].uv)) uv[0] = 10 - uv[0]
	UVEditor.loadData()
	await Vue.nextTick()
	check(panel.orientationMarkers()[2].local.y < -3, 'mirrored tick')
	UVEditor.panel.fold(true)
	await Vue.nextTick()
	await Vue.nextTick()
	check(!icons().length, 'folded')
	UVEditor.panel.fold(false)
	await Vue.nextTick()
	await Vue.nextTick()
	check(icons().length == 3, 'reopened')
	selected.empty()
	updateSelection()
	await Vue.nextTick()
	check(!icons().length, 'deselected')
	selected.push('one')
	updateSelection()
	await Vue.nextTick()
	check(icons().length == 3, 'partial selection')
	Object.assign(mesh.faces.one.uv, {a:[1,1], b:[9,9], c:[9.1,9]})
	UVEditor.loadData()
	await Vue.nextTick()
	let [, end, tick] = panel.orientationMarkers()
	check(Math.hypot(end.uv[0]-tick.uv[0], end.uv[1]-tick.uv[1]) * panel.inner_width / panel.uv_resolution[0] > 14, 'diagonal tick spacing')
	Modes.options.paint.select()
	await Vue.nextTick()
	check(!icons().length, 'paint mode')
}
