module.exports = async function ({ createAnimation, near, check }) {
	const { group, animation, bone } = createAnimation({name: 'fade', length: 1, loop: 'once'})
	group.opacity = 80
	bone.createKeyframe(0, 0, 'opacity', false)
	animation.blend_weight = '0.5'
	Timeline.time = 0.5
	function sample(clips, weights = {}) {
		Animator.showDefaultPose(true)
		Animator.stackOpacity(clips, weights)
		return group.mesh.previewOpacity
	}
	near(sample([animation], {[animation.uuid]: 0.5}), 60, 'controller and clip weights')
	near(sample([animation], {[animation.uuid]: 0}), 80, 'zero controller weight')
	const layer = new Animation({name: 'layer', length: 2}).add()
	layer.getBoneAnimator(group).createKeyframe(90, 0, 'opacity', false)
	near(sample([animation, layer]), 50, 'additive layer')
	layer.override = true
	near(sample([animation, layer]), 90, 'override layer')
	bone.muted.opacity = true
	check(sample([animation]) == null, 'muted track')
	bone.muted.opacity = false
	Timeline.time = 1
	near(sample([animation]), 40, 'once end pose')
	Timeline.time = 1.1
	check(sample([animation]) == null, 'completed once clip')
}
