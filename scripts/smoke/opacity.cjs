module.exports = async function () {
	const check = (ok, label) => { if (!ok) throw Error(label) }
	newProject('free')
	Dialog.open?.hide()
	const group = new Group({name: 'parent'}).init()
	const cube = new Cube({from: [-1,-1,-1], to: [1,1,1]}).addTo(group).init()
	const other = new Cube({from: [-1,-1,-1], to: [1,1,1]}).init()
	const mesh = new Mesh({}).init()
	const texture = new Texture({name: 'alpha.png', render_sides: 'front'}).add(false)
	texture.ctx.fillStyle = 'rgba(255,255,255,0.5)'
	texture.ctx.fillRect(0,0,texture.canvas.width,texture.canvas.height)
	texture.updateMaterial()
	for (const element of [cube, other]) {
		for (const face of Object.values(element.faces)) face.texture = texture.uuid
		element.preview_controller.updateFaces(element)
	}
	const source = texture.getMaterial()
	check(cube.mesh.material === source && other.mesh.material === source, 'shared texture')
	const setOpacity = opacity => {
		updateSelection()
		const form = Panels.element.form
		check(form.form_data.opacity.bar.style.display !== 'none', 'opacity input visible')
		form.setValues({opacity})
		form.updateValues({cause: 'input', changed_keys: ['opacity']})
	}
	group.select()
	setOpacity(50)
	check(group.opacity === 50 && cube.opacity === 100, 'group edit isolation')
	cube.select()
	mesh.markAsSelected()
	setOpacity(50)
	check(cube.opacity === 50 && mesh.opacity === 50, 'multi selection')
	Undo.undo()
	check(cube.opacity === 100 && mesh.opacity === 100, 'undo')
	Undo.redo()
	check(cube.opacity === 50 && mesh.opacity === 50, 'redo')
	const renderer = main_preview.renderer
	const target = new THREE.WebGLRenderTarget(16,16)
	const camera = new THREE.OrthographicCamera(-2,2,2,-2,0.1,100)
	camera.position.z = 10
	const scene = new THREE.Scene()
	const pixel = new Uint8Array(4)
	function alpha(element) {
		scene.children[0] = element.mesh
		renderer.setRenderTarget(target)
		renderer.render(scene, camera)
		renderer.readRenderTargetPixels(target, 8,8,1,1,pixel)
		renderer.setRenderTarget(null)
		return pixel[3]
	}
	const base = alpha(other)
	check(Math.abs(base-128) <= 1, 'texture alpha ' + base)
	check(Math.abs(alpha(cube)-32) <= 1, 'inherited alpha ' + pixel[3])
	check(other.mesh.material === source && cube.mesh.material.depthWrite === false, 'material isolation')
	other.select()
	setOpacity(75)
	check(other.mesh.material === cube.mesh.material, 'shared faded shader')
	other.mesh.position.x = 1
	cube.mesh.position.x = -1
	scene.children.splice(0, scene.children.length, cube.mesh, other.mesh)
	renderer.setRenderTarget(target)
	renderer.render(scene, camera)
	for (const [x, expected] of [[4,32],[12,96]]) {
		renderer.readRenderTargetPixels(target, x,8,1,1,pixel)
		check(Math.abs(pixel[3]-expected) <= 1, 'per draw alpha ' + pixel[3])
	}
	renderer.setRenderTarget(null)
	other.mesh.position.x = cube.mesh.position.x = 0
	// Keep the pivots coincident. The farther surface must draw first from either side.
	other.mesh.geometry.translate(0,0,-4)
	const drawn = []
	cube.mesh.onAfterRender = () => drawn.push('cube')
	other.mesh.onAfterRender = () => drawn.push('other')
	for (const z of [10,-10]) {
		main_preview.camera.position.set(0,0,z)
		main_preview.camera.lookAt(0,0,0)
		renderer.setRenderTarget(target)
		renderer.render(scene, main_preview.camera)
		renderer.setRenderTarget(null)
		check(drawn[0] === (z > 0 ? 'other' : 'cube'), 'transparent sorting ' + drawn)
		drawn.length = 0
	}
	other.mesh.geometry.translate(0,0,4)
	scene.children.length = 0
	setOpacity(100)
	check(other.mesh.material === source, 'restored original shader')
	Modes.options.animate.select()
	const animation = new Animation({name: 'fade', loop: 'loop', length: 2}).add()
	animation.select()
	cube.select()
	const track = animation.getBoneAnimator(cube)
	check(Timeline.selected_animator === track, 'outliner selection')
	for (const [time, value] of [[0,0],[1,100],[2,0]]) track.createKeyframe(value,time,'opacity',true)
	check(track.opacity.length === 3 && track.opacity[0].data_points[0].y === undefined, 'scalar')
	Undo.undo()
	check(track.opacity.length === 2, 'key undo')
	Undo.redo()
	check(track.opacity.length === 3, 'key redo')
	for (const [time, expected] of [[0,0],[0.5,32],[1,64],[2,0],[2.5,32]]) {
		Timeline.time = time
		Animator.preview()
		check(Math.abs(alpha(cube)-expected) <= 1, 'fade at ' + time + ' got ' + pixel[3])
	}
	Timeline.setTime(2)
	Timeline.start()
	check(Timeline.playing && Timeline.time === 0 && alpha(cube) === 0, 'playback loop boundary')
	Timeline.pause()
	Timeline.setTime(0.5)
	Animator.preview()
	track.opacity[0].select()
	updateKeyframeSelection()
	await Vue.nextTick()
	check(document.querySelector('#keyframe_bar_x')?.innerText.includes('%') && !document.querySelector('#keyframe_bar_y'), 'scalar editor')
	Undo.initEdit({keyframes: Timeline.selected})
	Panels.keyframe.inside_vue.updateInput('x', '30', 0)
	Undo.finishEdit('Edit opacity')
	check(track.opacity[0].calc('x') === 30, 'scalar input')
	Undo.undo()
	check(track.opacity[0].calc('x') === 0, 'input undo')
	Timeline.vue.graph_editor_open = true
	await Vue.nextTick()
	check(Timeline.vue.graphs.length === 1 && !Timeline.vue.graphs[0].includes('NaN'), 'single graph')
	Timeline.vue.graph_editor_open = false
	BarItems.keyframe_interpolation.onChange({value: 'step'})
	check(track.interpolate('opacity') === 0, 'step')
	Undo.undo()
	check(Math.abs(track.interpolate('opacity') - 50) < 0.001, 'interpolation undo ' + [track.interpolate('opacity'), Timeline.time, track.opacity[0].interpolation])
	for (const interpolation of ['bezier', 'catmullrom']) {
		BarItems.keyframe_interpolation.onChange({value: interpolation})
		const value = track.interpolate('opacity')
		check(value > 0 && value < 100, interpolation)
		Undo.undo()
	}
	track.toggleMuted('opacity')
	check(cube.mesh.previewOpacity == null, 'mute restores base')
	track.toggleMuted('opacity')
	const inserted = track.createKeyframe(null, 0.25, 'opacity', true)
	check(inserted.calc('x') === 25, 'sample at insertion')
	Undo.undo()
	mesh.select()
	const meshTrack = animation.getBoneAnimator(mesh)
	meshTrack.createKeyframe(null,0,'opacity',true)
	check(meshTrack.opacity[0].calc('x') === 50, 'mesh base')
	meshTrack.createKeyframe(0,1,'opacity',true)
	group.select()
	animation.getBoneAnimator(group).createKeyframe(80,0,'opacity',true)
	Animator.preview()
	check(Math.abs(alpha(cube)-51) <= 1, 'group track ' + pixel[3])
	check(Math.abs(mesh.mesh.previewOpacity - 25) < 0.001, 'mesh track')
	const bedrock = AnimationCodec.codecs.bedrock.compileAnimation(animation)
	check(!JSON.stringify(bedrock).includes('opacity'), 'invalid Bedrock channel')
	check(document.querySelector('.toast_notification')?.innerText.includes('.bbmodel'), 'export warning')
	check(!Codecs.gltf.buildAnimationTracks().length, 'invalid glTF tracks')
	const bone = animation.getBoneAnimator(group)
	bone.createKeyframe({x: 2}, 0, 'position', true)
	const clips = Codecs.gltf.buildAnimationTracks()
	check(clips.length === 1 && clips[0].tracks.length === 1 && clips[0].tracks[0].channel === 'position', 'transform export')
	Undo.undo()
	Modes.options.edit.select()
	check(Math.abs(alpha(cube)-32) <= 1, 'restore')
	cube.select()
	updateSelection()
	BarItems.duplicate.trigger()
	const copy = Cube.selected[0]
	check(copy !== cube && animation.animators[copy.uuid]?.opacity.length === 3, 'duplicate')
	Undo.undo()
	check(!animation.animators[copy.uuid], 'duplicate undo')
	Undo.redo()
	check(animation.animators[copy.uuid]?.opacity.length === 3, 'duplicate redo')
	group.select()
	updateSelection()
	BarItems.duplicate.trigger()
	const copiedGroup = Group.first_selected
	check(copiedGroup !== group && animation.animators[copiedGroup.uuid]?.opacity.length === 1, 'group duplicate')
	check(copiedGroup.children.every(child => animation.animators[child.uuid]?.opacity.length === 3), 'child duplicates')
	check(copiedGroup.children.length === 2, 'duplicated subtree')
	const json = JSON.parse(Codecs.project.compile())
	delete json.elements.find(e => e.uuid === other.uuid).opacity
	Codecs.project.load(json, {path: 'opacity.bbmodel', no_file: true})
	check(OutlinerNode.uuids[other.uuid].opacity === 100, 'legacy')
	check(OutlinerNode.uuids[cube.uuid].opacity === 50 && OutlinerNode.uuids[group.uuid].opacity === 50, 'base round trip')
	check(Animation.all[0].animators[copy.uuid].opacity.length === 3 && Animation.all[0].animators[group.uuid].opacity[0].calc('x') === 80, 'animation round trip')
	target.dispose()
	return 'opacity, texture alpha, hierarchy, animation, duplication and native IO'
}
