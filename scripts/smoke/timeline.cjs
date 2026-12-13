module.exports = async function ({ createAnimation, check, near }) {
	const { group, bone } = createAnimation({name: 'lane', length: 2, snapping: 24})
	group.select()
	const first = bone.createKeyframe({x: 1}, 0, 'position', true)
	updateSelection()
	await Vue.nextTick()
	const lane = document.getElementById(first.uuid)?.closest('.animator_channel_bar .keyframe_section')
	check(lane?.offsetWidth, 'position lane')
	const clientX = lane.getBoundingClientRect().left + 8 + Timeline.vue.size / 2
	const click = () => lane.dispatchEvent(new MouseEvent('dblclick', {clientX, bubbles: true}))
	click()
	check(bone.position.length === 2, 'created key')
	near(Timeline.time, 0.5, 'snapped time')
	click()
	check(bone.position.length === 2, 'duplicate key')
	Undo.undo()
	check(bone.position.length === 1, 'undo insertion')
}
