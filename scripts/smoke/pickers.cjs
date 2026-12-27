module.exports = async function ({ createProject, check }) {
	createProject()
	new Cube({from: [-4,-4,-4], to: [4,4,4]}).init().select()
	main_preview.loadAnglePreset({position: [15, 18, 40], target: [0, 0, 0], projection: 'perspective'})
	main_preview.controls.update()
	for (const tool of ['move_tool', 'resize_tool', 'stretch_tool']) {
		BarItems[tool].select()
		check(Toolbox.selected === BarItems[tool], tool + ' unavailable')
		updateSelection()
		main_preview.render()
		Transformer.update()
		Transformer.updateMatrixWorld(true)
		const canvas = Transformer.canvas
		const bounds = canvas.getBoundingClientRect()
		function hover(distance) {
			const p = Transformer.localToWorld(new THREE.Vector3(distance, 0, 0)).project(Transformer.camera)
			canvas.dispatchEvent(new MouseEvent('mousemove', {
				clientX: bounds.left + (1 + p.x) * bounds.width / 2,
				clientY: bounds.top + (1 - p.y) * bounds.height / 2, bubbles: true
			}))
			return Transformer.hoverAxis
		}
		check(hover(1) === 'X', tool + ' end handle')
		check(!hover(0.5), tool + ' shaft intercepts selection ' + Transformer.hoverAxis)
	}

	BarItems.rotate_tool.select()
	updateSelection()
	main_preview.render()
	Transformer.update()
	Transformer.updateMatrixWorld(true)
	const rotate = Transformer.children.find(child => child instanceof THREE.TransformGizmoRotate)
	const bounds = Transformer.canvas.getBoundingClientRect()
	function hoverPoint(object, point) {
		const p = object.localToWorld(point).project(Transformer.camera)
		Transformer.dispatchPointerHover({
			clientX: bounds.left + (1 + p.x) * bounds.width / 2,
			clientY: bounds.top + (1 - p.y) * bounds.height / 2,
			preventDefault() {}
		})
		return Transformer.hoverAxis
	}
	for (const axis of ['X', 'Y', 'Z']) {
		const [[arc], [grip]] = rotate.handleGizmos[axis]
		grip.geometry.computeBoundingBox()
		const center = grip.geometry.boundingBox.getCenter(new THREE.Vector3())
		check(hoverPoint(grip, center) === axis, axis + ' grip picked ' + Transformer.hoverAxis)
		for (const index of [6, 26]) {
			const point = new THREE.Vector3().fromBufferAttribute(arc.geometry.attributes.position, index)
			check(!hoverPoint(arc, point), axis + ' thin arc picked ' + Transformer.hoverAxis)
		}
	}
}
