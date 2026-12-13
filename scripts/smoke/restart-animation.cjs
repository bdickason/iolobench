module.exports = async function ({ createProject, pressKey }) {
	createProject()
	Modes.options.animate.select()
	const animation = new Animation({name: 'restart', loop: 'loop', length: 5}).add()
	animation.select()
	for (const loop of ['loop', 'hold']) {
		animation.loop = loop
		Timeline.custom_range.replace([2, 4])
		for (const state of ['paused', 'playing']) {
			Timeline.setTime(3)
			pressKey(32, 'Space', {shiftKey: true})
			Timeline.loop()
			if (!Timeline.playing || Timeline.time >= 0.5) throw Error(loop + ' restart from ' + state)
		}
		pressKey(36, 'Home')
		if (!Timeline.playing || Timeline.time < 2 || Timeline.time >= 2.5) throw Error('Home during playback')
		pressKey(32, 'Space')
		if (Timeline.playing) throw Error('Space did not pause')
		pressKey(36, 'Home')
		if (Timeline.playing || Timeline.time !== 2 || Timeline.custom_range[1] !== 4) throw Error('Home while paused')
	}
	return 'Restart, Space and Home passed in Loop and Hold'
}
