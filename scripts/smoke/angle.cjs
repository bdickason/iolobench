module.exports = async function () {
	newProject('free')
	Dialog.open?.hide()
	const cube = new Cube({ from: [-1, -1, -1], to: [1, 1, 1] }).init()
	cube.select()
	BarItems.rotate_tool.select()
	updateSelection()
	main_preview.loadAnglePreset({ position: [0, 0, 40], target: [0, 0, 0], projection: 'perspective' })
	main_preview.controls.update()
	main_preview.render()
	Transformer.update()
	Transformer.updateMatrixWorld(true)
	await new Promise((r) => setTimeout(r, 300))
	const t = Transformer,
		c = t.canvas,
		b = c.getBoundingClientRect(),
		cam = t.camera
	const center = t.getWorldPosition(new THREE.Vector3()),
		p = center.clone().project(cam)
	const x = b.left + ((1 + p.x) * b.width) / 2,
		y = b.top + ((1 - p.y) * b.height) / 2
	const radius =
		((center.clone().add(new THREE.Vector3(t.scale.x, 0, 0).applyQuaternion(cam.quaternion)).project(cam).x -
			p.x) *
			b.width) /
		2
	const fire = (type, a, shiftKey) =>
		c.dispatchEvent(
			new MouseEvent(type, {
				clientX: x + radius * Math.cos((a * Math.PI) / 180),
				clientY: y - radius * Math.sin((a * Math.PI) / 180),
				button: 0,
				bubbles: true,
				shiftKey,
			})
		)
	fire('mousemove', 35, false)
	fire('mousedown', 35, false)
	const m = TransformerModule.active
	for (const [a, shift, v] of [
		[42, false, 7.5],
		[79, true, 45],
		[118, true, 90],
		[127, true, 90],
		[171, true, 135],
		[214, true, 180],
		[260, true, 225],
		[171, true, 135],
		[80, true, 45],
		[35, true, 0],
		[-10, true, -45],
		[-54, true, -90],
	]) {
		fire('mousemove', a, shift)
		if (m.previous_value !== v || Math.abs(Math.trimDeg(cube.rotation[2] - v)) > 0.001)
			throw Error('expected ' + v + ' got ' + m.previous_value)
	}
	fire('mouseup', -54, true)
	Undo.undo()
	if (cube.rotation.some((n) => Math.abs(n) > 1e-6)) throw Error('undo')
	return 'Passed rotation and undo'
}
