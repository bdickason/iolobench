module.exports = async function () {
	newProject('free')
	Dialog.open?.hide()
	Modes.options.animate.select()
	const animation = new Animation({name: 'restart', loop: 'loop', length: 5}).add()
	animation.select()
	const press = (which, shiftKey = false) => {
		const code = which === 32 ? 'Space' : 'Home'
		for (const type of ['keydown', 'keyup']) {
			document.activeElement.dispatchEvent(new KeyboardEvent(type, {
				key: which === 32 ? ' ' : code, code, which, keyCode: which, shiftKey, bubbles: true, cancelable: true
			}))
		}
	}
	for (const loop of ['loop', 'hold']) {
		animation.loop = loop
		Timeline.custom_range.replace([2, 4])
		for (const state of ['paused', 'playing']) {
			Timeline.setTime(3)
			press(32, true)
			Timeline.loop()
			if (!Timeline.playing || Timeline.time >= 0.5) throw Error(loop + ' restart from ' + state)
		}
		press(36)
		if (!Timeline.playing || Timeline.time < 2 || Timeline.time >= 2.5) throw Error('Home during playback')
		press(32)
		if (Timeline.playing) throw Error('Space did not pause')
		press(36)
		if (Timeline.playing || Timeline.time !== 2 || Timeline.custom_range[1] !== 4) throw Error('Home while paused')
	}
	return 'Restart, Space and Home passed in Loop and Hold'
}
