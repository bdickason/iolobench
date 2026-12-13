module.exports = async function ({ createProject, near }) {
	createProject()
	const cube = new Cube({box_uv: false}).init()
	cube.select()
	updateSelection()
	UVEditor.getSelectedFaces(cube, true).replace(['north'])
	const panel = UVEditor.vue
	// Drive the real resize callbacks in UV units, independently of panel zoom.
	panel.drag = ({onStart, onDrag, onEnd}) => {
		onStart()
		onDrag(4, 0, {shiftKey: true})
		onEnd()
	}
	for (const method of ['resizeFace', 'scaleFaces']) {
		cube.faces.north.uv.replace([1, 1, 5, 3])
		const event = new MouseEvent('mousedown')
		if (method === 'resizeFace') panel.resizeFace('north', event, 1, 0)
		else panel.scaleFaces(event)
		near(cube.faces.north.uv[2], 9, method + ' width')
		near(cube.faces.north.uv[3], 5, method + ' height')
		Undo.undo()
		near(cube.faces.north.uv[2], 5, method + ' undo')
	}
}
