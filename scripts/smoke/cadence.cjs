module.exports = async function () {
	const check = (ok, label) => { if (!ok) throw Error(label) }
	const near = (a, b, label) => check(Math.abs(a - b) < 1e-6, label + ': ' + a + ' vs ' + b)
	newProject('free')
	Dialog.open?.hide()
	const group = new Group({name: 'pose'}).init()
	Modes.options.animate.select()
	const animation = new Animation({name: 'test', loop: 'hold', length: 1, snapping: 24}).add()
	animation.select()
	const bone = animation.getBoneAnimator(group)
	for (const time of [0, 1]) {
		bone.createKeyframe({x: time * 24, y: 'query.anim_time * 24'}, time, 'position', false)
		bone.createKeyframe({x: time * 96}, time, 'opacity', false)
	}
	function choose(cadence) {
		animation.propertiesDialog()
		check(Dialog.open.getFormResult().cadence === animation.cadence, 'dialog current value')
		Dialog.open.setFormValues({cadence})
		Dialog.open.confirm()
		check(animation.cadence === cadence && animation.snapping === 24, 'set ' + cadence)
	}
	function sample(frame, expected, playing = false) {
		Timeline.setTime(frame / 24)
		Animator.preview(playing)
		near(group.mesh.position.x, expected, 'position ' + animation.cadence)
		near(group.mesh.position.y, expected, 'expression')
		near(group.mesh.previewOpacity, expected * 4, 'opacity')
		near(Timeline.time, frame / 24, 'clock')
	}
	check(animation.cadence === 'continuous', 'default')
	sample(1.5, 1.5)
	choose('twos')
	animation.animators.effects = new EffectAnimator(animation)
	sample(1.99, 0, true)
	near(animation.animators.effects.last_displayed_time, 1.99 / 24, 'effect clock')
	sample(2, 2)
	sample(3, 2)
	near(animation.getBoneAnimator(group).interpolate('position')[0], 3, 'editing curve')
	Undo.undo()
	check(animation.cadence === 'continuous', 'undo')
	Undo.redo()
	check(animation.cadence === 'twos', 'redo')
	choose('ones')
	sample(1.5, 1)
	choose('threes')
	sample(2.99, 0)
	sample(3, 3)
	animation.loop = 'loop'
	sample(28, 3)
	const other = new Animation({name: 'other', length: 2, cadence: 'twos'}).add()
	const second = new Group({name: 'other'}).init()
	other.getBoneAnimator(second).createKeyframe({x: 'query.anim_time * 24'}, 0, 'position', false)
	other.playing = true
	sample(4.5, 3)
	near(second.mesh.position.x, 4, 'independent cadence')
	const json = JSON.parse(Codecs.project.compile())
	delete json.animations[1].cadence
	Codecs.project.load(json, {path: 'cadence.bbmodel', no_file: true})
	check(Animation.all[0].cadence === 'threes' && Animation.all[1].cadence === 'continuous', 'native reload')
	return 'Cadence dialog, poses, expressions, opacity, editing, undo, layering and native reload'
}
