module.exports = async function ({ createAnimation }) {
	const { group, bone: track } = createAnimation({name: 'path', length: 2, loop: 'loop'})
	group.select()
	const key = track.createKeyframe({x: 0}, 0, 'position', true)
	track.createKeyframe({x: 5}, 1, 'position', true)
	key.select()
	updateSelection()
	await Vue.nextTick()
	const button = document.querySelector('[toolbar_item="timeline_graph_editor"] + [toolbar_item="toggle_motion_trails"]')
	if (!button?.offsetWidth) throw Error('Missing path toggle beside graph editor')
	const icon = button.querySelector('.icon')
	if (getComputedStyle(icon, '::before').maskImage === 'none') throw Error('Missing path icon')
	function check(visible) {
		const trail = Animator.motion_trail
		if (!!(trail.parent && trail.children.length) !== visible) throw Error('Trail visibility ' + visible)
		if (button.classList.contains('enabled') !== visible) throw Error('Toolbar state')
		const label = visible ? 'Hide Animation Path' : 'Show Animation Path'
		if (button.querySelector('.tooltip').firstChild.textContent !== label) throw Error(label)
		if (!Timeline.selected.includes(key)) throw Error('Keyframe lost')
	}
	check(true)
	Timeline.start()
	button.click()
	updateSelection()
	Timeline.loop()
	check(false)
	button.click()
	check(true)
	if (!Timeline.playing) throw Error('Playback stopped')
	Timeline.pause()
	settings.motion_trails.set(false)
	Settings.save()
	check(false)
	group.unselect()
	updateSelection()
	button.click()
	if (Animator.motion_trail.children.length) throw Error('Restored stale path after deselection')
	return 'Path toggled during playback with keyframe selected'
}
