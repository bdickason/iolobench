module.exports = async function () {
	newProject('free')
	Dialog.open?.hide()
	const el = new Mesh({}).init()
	el.select()
	BarItems.selection_mode.set('edge')
	const keys = Object.keys(el.vertices),
		edge = [keys[0], keys[4]]
	el.getSelectedEdges(true).push(edge)
	el.getSelectedVertices(true).push(...edge)
	updateSelection()
	const lines = el.mesh.selectedEdges
	if (!lines?.visible) throw Error('missing edge')
	main_preview.render()
	const renderer = new THREE.WebGLRenderer({ antialias: false })
	renderer.setSize(300, 200)
	const sc = new THREE.Scene(),
		cam = new THREE.PerspectiveCamera(45, 1.5, 0.1, 500)
	sc.add(lines)
	cam.position.y = 4
	const gl = renderer.getContext(),
		px = new Uint8Array(800)
	for (let z of [12, 100]) {
		cam.position.z = z
		renderer.render(sc, cam)
		gl.readPixels(150, 0, 1, 200, gl.RGBA, gl.UNSIGNED_BYTE, px)
		let n = px.filter((v, i) => i % 4 === 0 && v > 200).length
		if (n !== 3) throw Error('width ' + n)
	}
	el.mesh.add(lines)
	Canvas.withoutGizmos(() => {
		if (lines.visible) throw Error('capture')
	})
	el.vertices[edge[0]][0] = 3
	el.preview_controller.updateGeometry(el)
	if (lines.geometry.attributes.instanceStart.getX(0) !== 3) throw Error('move')
	el.getSelectedEdges(true).push([keys[0], keys[1]])
	updateSelection()
	if (lines.geometry.instanceCount !== 2) throw Error('multi')
	el.getSelectedEdges().pop()
	updateSelection()
	if (lines.geometry.instanceCount !== 1) throw Error('shrink')
	Canvas.outlineObjects([el])
	if (Canvas.outlines.children.some((c) => c.children.length)) throw Error('ghost')
	BarItems.selection_mode.set('face')
	updateSelection()
	if (lines.visible) throw Error('face')
	return 'Passed edge width, movement and mode switch'
}
