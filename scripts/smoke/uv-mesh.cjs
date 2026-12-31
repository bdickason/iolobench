module.exports = async function ({createProject, check, near, pressKey}) {
	createProject()
	const stale = {a: [4, 11], b: [12, 11], c: [12.25, 6], d: [4.25, 6]}
	const vertices = {a: [0, 0, 0], b: [8, 0, 0], c: [8, 3, 4], d: [0, 3, 4], e: [0, -1, 0]}
	const ramp = new Mesh({vertices, faces: {
		top: {vertices: ['a', 'b', 'c', 'd'], uv: stale},
		side: {vertices: ['b', 'a', 'e'], uv: {b: [8, 0], a: [0, 0], e: [0, 1]}}
	}}).init()
	ramp.select()
	BarItems.selection_mode.set('face')
	ramp.getSelectedFaces(true).replace(['top'])
	updateSelection()
	const top = () => ramp.faces.top.uv
	const state = () => JSON.stringify(top())
	const fit = BarItems.fit_uv_to_geometry
	const initial = state()
	const side = JSON.stringify(ramp.faces.side.uv)
	const index = Undo.index
	check(fit.conditionMet(), 'isolated ramp')
	fit.trigger()
	check(top().a.equals(stale.a) && top().b.equals(stale.b) && top().c.equals([12, 6]) && top().d.equals([4, 6]), 'fit slope ' + state())
	check(JSON.stringify(ramp.faces.side.uv) === side && JSON.stringify(ramp.vertices) === JSON.stringify(vertices), 'only top')
	fit.trigger()
	check(Undo.index === index + 1 && !Undo.current_save, 'idempotent')
	Undo.undo()
	check(state() === initial, 'restore shear')
	for (const sign of [-1, 1]) {
		for (const [key, [u, v]] of Object.entries(stale)) {
			top()[key] = [8 - sign * (v - 11) / 2, 4 + (u - 4) / 2]
		}
		fit.trigger()
		check(top().a.equals([8, 4]) && top().b.equals([8, 8]), 'reference edge')
		check(top().c.equals([8 + sign * 2.5, 8]) && top().d.equals([8 + sign * 2.5, 4]), 'handedness')
		Undo.undo()
	}
	ramp.getSelectedFaces().push('side')
	check(!fit.conditionMet(), 'multiple faces')
	ramp.getSelectedFaces().pop()
	ramp.vertices.c[1] += 1
	check(!fit.conditionMet(), 'non-planar')
	ramp.vertices.c[1] -= 1
	top().a = [4, 2]
	top().b = [12, 2]
	top().c = [12, 1]
	top().d = [4, 1]
	const outside = state()
	fit.trigger()
	check(state() === outside && Undo.index === index, 'outside sheet')
	top().b = top().a.slice()
	fit.trigger()
	check(Undo.index === index, 'zero UV edge')

	const panel = UVEditor.vue
	const toggle = BarItems.move_texture_with_uv
	const mouse = (type, x, y, keys = {}) => new MouseEvent(type, {
		clientX: 100 + Math.round(x * panel.inner_width / UVEditor.getUVWidth()),
		clientY: 100 + Math.round(y * panel.inner_height / UVEditor.getUVHeight()),
		bubbles: true, cancelable: true, ...keys
	})
	const start = (keys = {}) => panel.dragFace(ramp, 'top', mouse('mousedown', 0, 0, keys))
	const move = (x, y, keys) => document.dispatchEvent(mouse('mousemove', x, y, keys))
	const release = () => document.dispatchEvent(mouse('mouseup', 0, 0))
	const cancel = () => { pressKey(27, 'Escape'); release() }
	const drag = (x, y, keys) => { start(keys); move(x, y); release() }
	const rectangle = (x, y, w, h) => Object.assign(top(), {a: [x,y+h], b: [x+w,y+h], c: [x+w,y], d: [x,y]})
	rectangle(3, 3, 4, 3)
	UVEditor.loadData()
	await Vue.nextTick()
	check(toggle.value, 'default mesh move')
	drag(1, 0)
	check(top().a[0] === 4, 'untextured move')
	Undo.undo()

	async function sheet(size) {
		const canvas = document.createElement('canvas')
		canvas.width = canvas.height = size
		const ctx = canvas.getContext('2d')
		ctx.fillStyle = 'red'
		ctx.fillRect(3, 3, 1, 1)
		ctx.fillStyle = 'blue'
		ctx.fillRect(4, 3, 1, 2)
		ctx.fillRect(8, 4, 1, 1)
		const tex = new Texture({name: 'ramp.png', uv_width: 16, uv_height: 16}).fromDataURL(canvas.toDataURL()).add(false)
		await tex.img.decode()
		ramp.faces.top.texture = tex.uuid
		updateSelection()
		UVEditor.loadData()
		await Vue.nextTick()
		return tex
	}
	const tex = await sheet(16)
	const image = () => tex.canvas.toDataURL()
	const pixel = (x, y) => Array.from(tex.ctx.getImageData(x, y, 1, 1).data).join()
	const before = image(), uv = state()
	// An image-editor link can survive in a saved model long after the tab is gone.
	const linked = new ModelProject()
	linked.textures.push(new Texture({}, tex.uuid))
	tex.sync_to_project = linked.uuid
	drag(1, 0)
	unchanged('active sync')
	check(document.querySelector('#quick_message_box')?.textContent === tl('uv_editor.artwork_synced'), 'active sync warning')
	linked.textures.pop()
	check(!tex.getSyncTarget(), 'missing texture in linked project')
	ModelProject.all.remove(linked)
	check(tex.sync_to_project === linked.uuid && !tex.getSyncTarget(), 'stale image tab ID')
	start()
	check(Interface.cursor_tooltip.textContent === tl('uv_editor.move_artwork'), 'artwork hint')
	move(1, 0, {altKey: true})
	check(pixel(3, 3) === '0,0,0,0' && pixel(4, 3) === '255,0,0,255' && pixel(5, 3) === '0,0,255,255', 'one-pixel overlap and live preview')
	release()
	await tex.img.decode()
	const after = image()
	check(Undo.index === index + 1 && top().a[0] === 4 && after !== before, 'one artwork edit')
	Undo.undo()
	await tex.img.decode()
	check(image() === before && state() === uv, 'undo UV and bitmap')
	Undo.redo()
	await tex.img.decode()
	check(image() === after && top().a[0] === 4, 'redo UV and bitmap')
	Undo.undo()
	await tex.img.decode()
	function unchanged(why) {
		check(image() === before && state() === uv && Undo.index === index && !Undo.current_save, why + ' ' + [image() === before, state(), Undo.index, index, !!Undo.current_save, document.querySelector('#quick_message_box')?.innerText])
	}
	start(); move(1, 0); pressKey(90, 'KeyZ', {metaKey: true})
	check(pixel(4, 3) === '255,0,0,255' && top().a[0] === 4, 'undo cannot interrupt preview')
	cancel(); unchanged('escape')
	start(); move(1, 0); move(0, 0); release(); unchanged('round trip')
	drag(5, 1)
	check(pixel(8, 4) === '255,0,0,255', 'overwrite destination paint')
	Undo.undo()
	await tex.img.decode()
	unchanged('restore overwritten pixel')
	start(); move(-30, 0); move(0, 0); release(); unchanged('off-sheet round trip')
	drag(-24, 0)
	await tex.img.decode()
	await Vue.nextTick()
	check(panel.has_off_sheet && panel.$refs.off_sheet.firstChild && pixel(3, 3) === '0,0,0,0', 'temporary pixels outside')
	await UVEditor.focusOnSelection(false)
	await new Promise(resolve => setTimeout(resolve, 160))
	const polygon = document.querySelector('.mesh_uv_face.selected polygon').getBoundingClientRect()
	const hit = document.elementFromPoint(polygon.x + polygon.width / 2, polygon.y + polygon.height / 2)
	check(hit?.closest('.mesh_uv_face.selected'), 'focus and hit fully outside face ' + JSON.stringify(polygon) + hit?.outerHTML.slice(0,100))
	drag(24, 0)
	panel.centerView()
	await tex.img.decode()
	check(image() === before && state() === uv, 'fully outside and back')
	Undo.undo()
	await tex.img.decode()
	Undo.undo()
	await tex.img.decode()
	unchanged('undo temporary artwork')
	start(); move(2, 0); move(6, 0); release()
	check(pixel(9, 3) === '255,0,0,255' && pixel(8, 4) === '0,0,255,255', 'cross occupied area')
	Undo.undo()
	await tex.img.decode()
	const hidden = new Mesh({visibility: false, vertices, faces: {
		other: {vertices: ['a','b','c'], uv: {a:[3,3], b:[4,3], c:[3,4]}, texture: tex.uuid}
	}}).init()
	check(Outliner.elements.includes(hidden) && hidden.faces.other.getTexture() === tex, 'hidden texture ' + hidden.faces.other.texture)
	drag(1, 0)
	check(pixel(3, 3) === '255,0,0,255' && pixel(4, 3) === pixel(3, 3), 'copy shared source')
	Undo.undo()
	await tex.img.decode()
	start({altKey: true})
	check(Interface.cursor_tooltip.textContent === tl('uv_editor.uv_only'), 'remap hint')
	move(1, 0); release()
	check(image() === before && top().a[0] === 4, 'option latched')
	Undo.undo()
	for (let point of Object.values(hidden.faces.other.uv)) point[0] += 4
	start(); move(4, 0)
	await Vue.nextTick()
	check(panel.artwork_overlaps.has(hidden.faces.other) && document.querySelector('.uv_artwork_overlaps polygon'), 'overlap preview')
	release()
	check(pixel(7, 3) === '255,0,0,255', 'hidden destination')
	Undo.undo()
	await tex.img.decode()
	hidden.faces.other.uv = {a: [3,3], b: [3,3], c: [3,3]}
	drag(1, 0)
	check(pixel(3, 3) === '255,0,0,255', 'hidden collapsed source')
	Undo.undo()
	await tex.img.decode()
	hidden.faces.other.texture = false
	const folded = new Mesh({vertices, visibility: false, faces: {
		quad: {vertices: ['a','b','c','d'], uv: {a:[0,0], b:[8,0], c:[3,3], d:[0,8]}, texture: tex.uuid}
	}}).init()
	check(folded.faces.quad.getOccupationMatrix(true, [0,0], {}, true)[5]?.[0], 'folded UV coverage')
	folded.faces.quad.texture = false
	tex.layers_enabled = true
	drag(1, 0); unchanged('layers')
	tex.layers_enabled = false
	const frames = tex.frameCount
	Object.defineProperty(tex, 'frameCount', {value: 2, configurable: true})
	drag(1, 0); unchanged('animation frames')
	delete tex.frameCount
	check(tex.frameCount === frames, 'static again')
	toggle.set(false)
	drag(1, 0)
	check(image() === before && top().a[0] === 4, 'explicit off')
	Undo.undo()
	toggle.set(true)
	// A triangle leaves the blue pixel at (4,4) outside its occupied half.
	ramp.faces.side.texture = tex.uuid
	ramp.faces.side.uv = {a: [3,3], b: [5,3], e: [3,5]}
	ramp.faces.top.texture = false
	ramp.getSelectedFaces(true).replace(['side'])
	updateSelection()
	panel.dragFace(ramp, 'side', mouse('mousedown', 0, 0))
	move(0, 5)
	release()
	check(pixel(3, 8) === '255,0,0,255' && pixel(4, 4) === '0,0,255,255', 'triangle mask')
	Undo.undo()
	await tex.img.decode()
	ramp.faces.side.texture = false
	ramp.faces.top.texture = tex.uuid
	ramp.getSelectedFaces(true).replace(['top'])
	updateSelection()
	unchanged('immediate undo')

	panel.turnMeshUV(90, {altKey: true})
	check(image() === before && state() !== uv, 'Option rotates UV only')
	Undo.undo()
	for (let i = 0; i < 4; i++) {
		panel.turnMeshUV(90)
		await tex.img.decode()
	}
	check(image() === before && state() === uv, 'four quarter turns with mixed odd and even dimensions')
	for (let i = 0; i < 4; i++) {
		Undo.undo()
		await tex.img.decode()
	}
	const dense = await sheet(64)
	ramp.faces.side.texture = tex.uuid
	ramp.getSelectedFaces().push('side')
	drag(1, 0); unchanged('multiple textures')
	ramp.getSelectedFaces().replace(['top'])
	ramp.faces.side.texture = false
	updateSelection()
	rectangle(0.625, 0.625, 3, 4)
	const denseStart = dense.canvas.toDataURL(), fractional = state()
	const fine = {metaKey: true}
	for (const zoom of [1, 3]) {
		UVEditor.setZoom(zoom)
		await Vue.nextTick()
		drag(0.25, 0.25)
		await dense.img.decode()
		check(top().d.equals([0.875, 0.875]) && dense.ctx.getImageData(4, 4, 1, 1).data[0] === 255, 'one bitmap pixel at zoom ' + zoom)
		drag(-0.25, -0.25)
		await dense.img.decode()
		check(state() === fractional && dense.canvas.toDataURL() === denseStart, 'exact return at zoom ' + zoom)
	}
	start(fine)
	move(1, 0, fine)
	check(state() === fractional, 'precision artwork stays on pixel')
	move(2.5, 0, fine)
	near(top().d[0], 0.875, 'slowed artwork')
	move(2.55, 0)
	near(top().d[0], 0.875, 'no jump when leaving precision')
	cancel()
	start({altKey: true})
	move(1, 0)
	move(1.25, 0, fine)
	near(top().d[0], 1.65, 'subpixel relative to last move')
	move(1.5, 0)
	near(top().d[0], 1.9, 'resume at fractional position')
	cancel()
	check(state() === fractional && dense.canvas.toDataURL() === denseStart, 'cancel precision')

	UVEditor.setZoom(1)
	dense.wrap_mode = 'limited'
	rectangle(4, 4, 8, 5)
	UVEditor.loadData()
	await Vue.nextTick()
	const handles = () => Array.from(document.querySelectorAll('#uv_selection_frame .uv_resize_handle'))
	const grab = (direction, keys) => handles().find(el => el.style.cursor === direction + '-resize').dispatchEvent(mouse('mousedown', 0, 0, keys))
	check(handles().length === 8 && document.querySelector('.mesh_uv_face.selected .uv_mesh_vertex'), 'handles and vertices')
	const initialSize = state(), resizeIndex = Undo.index
	grab('se'); move(8, 5, {shiftKey: true}); release()
	check(top().d.equals([4, 4]) && top().b.equals([20, 14]) && Undo.index === resizeIndex + 1, 'Shift corner 16 × 10')
	Undo.undo()
	grab('w'); move(-1, 3); release()
	check(top().a.equals([3, 9]) && top().b.equals([12, 9]) && top().d.equals([3, 4]), 'side only')
	Undo.undo()
	grab('nw'); move(12, 9)
	check(top().d[0] < 12 && top().d[1] < 9, 'prevent flip')
	cancel()
	grab('s', fine); move(0, 1, fine)
	check(top().a[1] > 9 && top().a[1] < 9.25, 'precision resize')
	cancel()
	grab('ne'); move(1, 0); move(0, 0); release()
	check(Undo.index === resizeIndex && state() === initialSize, 'resize cancel and no-op')
	ramp.faces.side.texture = dense.uuid
	ramp.faces.side.uv = {a: [4,9], b: [12,9], e: [8,11]}
	ramp.getSelectedFaces().push('side')
	updateSelection()
	check(!fit.conditionMet(), 'joined selection')
	grab('ne'); move(1, -1); release()
	for (const key of ['a', 'b']) check(top()[key].equals(ramp.faces.side.uv[key]), 'joined ' + key)
	check(dense.canvas.toDataURL() === denseStart, 'resize leaves paint')
	Undo.undo()
	ramp.getSelectedFaces().replace(['top'])
	check(!fit.conditionMet(), 'welded face')

	// Asymmetry distinguishes bounds center (8, 6.5) from vertex average.
	top().c[0] -= 1
	updateSelection()
	await Vue.nextTick()
	const turnStart = state(), turnIndex = Undo.index
	BarItems.uv_rotate_right.trigger()
	const clockwise = state()
	check(top().d.equals([10.5, 2.5]) && Undo.index === turnIndex + 1, 'quarter turn around bounds center')
	Undo.undo()
	const angle = document.querySelector('.uv_mesh_angle input')
	const panelRect = panel.$refs.main.getBoundingClientRect()
	const inputRect = angle.getBoundingClientRect()
	check(inputRect.width > 0 && inputRect.left >= panelRect.left && inputRect.right <= panelRect.right, 'numeric input fits the UV panel')
	function typeAngle(value) {
		angle.focus()
		angle.value = value
		angle.dispatchEvent(new Event('input', {bubbles: true}))
	}
	typeAngle(9)
	typeAngle(90)
	check(state() === clockwise && Undo.index === turnIndex, 'relative numeric preview')
	pressKey(13, 'Enter')
	check(state() === clockwise && Undo.index === turnIndex + 1, 'numeric 90 matches Rotate Right')
	Undo.undo()
	typeAngle(0.375)
	near(top().d[1], 6.5 - 4 * Math.sin(Math.degToRad(0.375)) - 2.5 * Math.cos(Math.degToRad(0.375)), 'exact decimal turn')
	cancel()
	check(state() === turnStart && Undo.index === turnIndex, 'cancel numeric turn')
	typeAngle(360)
	pressKey(13, 'Enter')
	check(state() === turnStart && Undo.index === turnIndex, 'whole turn no-op')
	const frame = panel.$refs.frame, rect = frame.getBoundingClientRect()
	const cx = rect.left + frame.clientLeft + panel.inner_width / 2
	const cy = rect.top + frame.clientTop + panel.inner_height * 6.5 / 16
	function turnEvent(type, x, y, keys) {
		return new MouseEvent(type, {clientX: Math.round(cx+x), clientY: Math.round(cy+y), bubbles: true, cancelable: true, ...keys})
	}
	const turn = keys => document.querySelector('#uv_rotate_handle').dispatchEvent(turnEvent('mousedown', 0, -100, keys))
	turn()
	document.dispatchEvent(turnEvent('mousemove', 100, 4, {shiftKey: true}))
	check(Interface.cursor_tooltip?.textContent.includes('90°'), 'rotation angle shown')
	release()
	check(state() === clockwise && Undo.index === turnIndex + 1, 'handle 90 matches Rotate Right')
	Undo.undo()
	turn(fine)
	document.dispatchEvent(turnEvent('mousemove', 6, -100, fine))
	check(top().d[1] < 4 && top().d[1] > 3.93, 'fine turn less than one degree')
	cancel()
	check(state() === turnStart && Undo.index === turnIndex && dense.canvas.toDataURL() === denseStart, 'cancel handle, untouched drawing')
	dense.wrap_mode = 'limited'
	rectangle(0, 0, 8, 3)
	const atEdge = state()
	panel.turnMeshUV(90)
	check(top().d.equals([5.5,-2.5]) && Undo.index === turnIndex + 1, 'rotate past limited edge')
	Undo.undo()
	await dense.img.decode()
	check(state() === atEdge, 'undo at edge')

	ramp.faces.side.texture = false
	ramp.faces.top.texture = tex.uuid
	tex.wrap_mode = 'limited'
	rectangle(3, 3, 2, 8)
	updateSelection()
	UVEditor.loadData()
	await Vue.nextTick()
	// Paint both sides of the future boundary with distinct colors.
	tex.edit(() => {
		for (let i = 0; i < 16; i++) {
			tex.ctx.fillStyle = 'rgb(' + (10 + i * 13) + ', 50, 100)'
			tex.ctx.fillRect(3 + i % 2, 3 + Math.floor(i / 2), 1, 1)
		}
	}, {no_undo: true})
	await tex.img.decode()
	const painted = image()
	const colors = Array.from({length: 16}, (_, i) => pixel(3 + i % 2, 3 + Math.floor(i / 2)))
	drag(11, 0)
	await tex.img.decode()
	panel.turnMeshUV(90)
	await tex.img.decode()
	await Vue.nextTick()
	check(top().d.equals([19,6]) && panel.has_off_sheet, 'ramp turned partly outside')
	const saved = image()
	const model = Codecs.project.compile({raw: true, bitmaps: true})
	check(model.textures.find(t => t.uuid === tex.uuid).source === saved, 'save includes in-bounds PNG only')
	start(); move(-6, 0); cancel()
	await Vue.nextTick()
	check(image() === saved && panel.has_off_sheet, 'cancel return preserves temporary pixels')
	ramp.getSelectedFaces().replace(['side'])
	updateSelection()
	await Vue.nextTick()
	ramp.getSelectedFaces().replace(['top'])
	updateSelection()
	await Vue.nextTick()
	drag(-6, 0)
	await tex.img.decode()
	check(colors.every((color, i) => pixel(12 - Math.floor(i / 2), 6 + i % 2) === color), 'all rotated ramp pixels')
	check(!panel.has_off_sheet, 'all art back inside')
	Undo.undo()
	await tex.img.decode()
	check(image() === saved && panel.has_off_sheet, 'undo restores temporary art')
	Undo.redo()
	await tex.img.decode()
	check(pixel(12,6) === colors[0] && !panel.has_off_sheet, 'redo restored ramp')
	Undo.undo()
	await tex.img.decode()
	panel.turnMeshUV(-90)
	await tex.img.decode()
	drag(-11, 0)
	await tex.img.decode()
	check(image() === painted, 'inverse turn after undo restores source exactly')
}
