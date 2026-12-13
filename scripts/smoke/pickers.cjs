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
}
