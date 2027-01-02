module.exports = async function ({createProject, check, near}) {
	createProject()
	const action = BarItems.generate_uv_layout
	check(!action.conditionMet(), 'empty selection')
	const tools = Toolbars.uv_editor.children
	check(BarItems.uv_auto && !tools.includes(BarItems.uv_auto), 'Auto UV remains available for customization')
	check(tools[tools.indexOf(BarItems.uv_maximize)+1] === action, 'default UV toolbar position')
	const menu = UVEditor.menu.structure
	check(!menu.includes('uv_auto') && menu[menu.indexOf('uv_maximize')+1] === action.id, 'default UV menu position')
	// Kelethin ramp translated to the origin, including the sideways shear.
	const vertices = {a:[34,4,0], b:[60.28207,63.9,-168.96477], c:[34,0,0], d:[60.28207,59.9,-168.96477],
		e:[0,4,0], f:[26.28207,63.9,-168.96477], g:[0,0,0], h:[26.28207,59.9,-168.96477]}
	const faces = {}
	for (const keys of ['bacd','gefh','eabf','dcgh','caeg','fbdh']) faces[keys] = {vertices: [...keys]}
	const ramp = new Mesh({vertices, faces}).init()
	ramp.select()
	BarItems.selection_mode.set('object')
	updateSelection()
	const canvas = document.createElement('canvas')
	canvas.width = canvas.height = 256
	canvas.getContext('2d').fillRect(1,2,3,4)
	const tex = new Texture({name:'ramp.png', uv_width:256, uv_height:256}).fromDataURL(canvas.toDataURL()).add(false)
	await tex.img.decode()
	for (const face of Object.values(ramp.faces)) face.texture = tex.uuid
	const image = tex.canvas.toDataURL()
	const state = () => JSON.stringify(Object.values(ramp.faces).map(f => f.uv))
	const before = state(), index = Undo.index
	const checkLayoutUI = disabled => {
		Toolbars.uv_editor.update()
		const button = Toolbars.uv_editor.node.querySelector('[toolbar_item="generate_uv_layout"]')
		UVEditor.menu.open(button)
		const hint = disabled ? tl('action.generate_uv_layout.selection') : action.description
		check(button?.getAttribute('aria-disabled') === String(disabled) &&
			button.querySelector('.tooltip_description').textContent === hint, 'toolbar selection hint')
		check(action.menu_node.isConnected && action.menu_node.getAttribute('aria-disabled') === String(disabled) &&
			action.menu_node.title === hint, 'menu selection hint')
		UVEditor.menu.hide()
	}
	BarItems.selection_mode.set('vertex')
	updateSelection()
	checkLayoutUI(true)
	action.trigger()
	check(Undo.index === index && before === state(), 'disabled layout leaves UVs alone')
	BarItems.selection_mode.set('object')
	updateSelection()
	checkLayoutUI(false)
	check(action.conditionMet(), 'whole mesh')
	action.trigger()
	await Vue.nextTick()
	check(UVEditor.vue.texture === tex && UVEditor.vue.$el.querySelectorAll('.mesh_uv_face polygon').length === 6, 'six UV panel outlines')
	const preview = ramp.mesh.geometry.attributes.uv
	near(preview.getX(0), ramp.faces.bacd.uv.b[0] / tex.getUVWidth(), 'preview U')
	near(preview.getY(0), 1 - ramp.faces.bacd.uv.b[1] / tex.getUVHeight(), 'preview V')
	const after = state()
	action.trigger()
	check(after !== before && Undo.index === index+1, 'one layout edit')
	const rects = []
	const length = (a,b) => Math.hypot(...a.map((v,i) => v-b[i]))
	let scale
	for (const [key,face] of Object.entries(ramp.faces)) {
		const r = face.getBoundingRect()
		check(r.ax >= 1 && r.ay >= 1 && r.bx <= 255 && r.by <= 255, 'sheet bounds')
		for (const s of rects) check(Math.max(s.ax-r.bx, r.ax-s.bx, s.ay-r.by, r.ay-s.by) >= 1.99, 'padding')
		rects.push(r)
		for (const [a,b] of face.getEdges()) {
			const density = length(face.uv[a], face.uv[b]) / length(vertices[a], vertices[b])
			scale ??= density
			near(density, scale, 'consistent edge density')
		}
		const diagonal = face.getEdges().filter(([a,b]) => face.uv[a].every((v,i) => Math.abs(v-face.uv[b][i]) > 1e-6))
		check(diagonal.length === (['bacd','gefh'].includes(key) ? 2 : 0), 'shape '+key)
	}
	check(scale > 1.3 && rects.length === 6, 'six paintable islands')
	check(tex.canvas.toDataURL() === image && tex.width === 256 && tex.height === 256, 'untouched texture')
	Undo.undo()
	check(state() === before, 'undo layout')
	Undo.redo()
	check(state() === after, 'redo layout')
	BarItems.selection_mode.set('face')
	ramp.getSelectedFaces(true).replace(['eabf'])
	const other = JSON.stringify(ramp.faces.dcgh.uv)
	action.trigger()
	check(JSON.stringify(ramp.faces.dcgh.uv) === other, 'unselected unchanged')
	const deck = ramp.faces.eabf.getBoundingRect()
	for (const i of [0,1,3,4,5]) {
		const r = rects[i]
		check(deck.bx <= r.ax || deck.by <= r.ay || deck.ax >= r.bx || deck.ay >= r.by, 'reserve unselected')
	}

	createProject()
	const square = new Mesh({vertices:{a:[0,0,0], b:[4,0,0], c:[4,4,0], d:[0,4,0]},
		faces:{one:{vertices:['a','b','c']}, two:{vertices:['a','c','d']}}}).init()
	square.select()
	BarItems.selection_mode.set('face')
	square.getSelectedFaces(true).empty()
	updateSelection()
	check(!action.conditionMet(), 'no component faces')
	square.getSelectedFaces(true).replace(['one','two'])
	action.trigger()
	check(square.faces.one.getUVIsland().length === 2 && !Texture.all.length, 'joined without texture')
	const uv = square.faces.one.uv
	check(uv.a.some((n,i) => Math.abs(n-uv.b[i]) < 1e-6), 'align outside edge')
	square.setSeam(['a','c'], 'divide')
	action.trigger()
	check(square.faces.one.getUVIsland().length === 1, 'cut seam')
	square.getSelectedFaces(true).replace(['one'])
	const size = Project.texture_width
	Object.assign(square.faces.two.uv, {a:[0,0], c:[size,size], d:[0,size]})
	action.trigger()
	check(Object.values(square.faces.one.uv).every(([x,y]) => x > y), 'pack outside reserved triangle')
	const blocked = new Cube({from:[0,0,0], to:[1,1,1]}).init()
	blocked.faces.north.uv = [0,0,size,size]
	blocked.faces.north.texture = false
	const history = Undo.index
	action.trigger()
	check(Undo.index === history && !Undo.current_save, 'full sheet has no partial edit')
}
