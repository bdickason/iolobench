// Serialized into the renderer. Keep dependencies inside the factory.
module.exports = function () {
	function check(ok, label) {
		if (!ok) throw Error(label)
	}
	function near(actual, expected, label) {
		check(Math.abs(actual - expected) < 1e-6, label + ': ' + actual + ' vs ' + expected)
	}
	function createProject(format = 'free') {
		newProject(format)
		Dialog.open?.hide()
	}
	function createAnimation(options) {
		createProject()
		const group = new Group({name: 'pose'}).init()
		Modes.options.animate.select()
		const animation = new Animation(options).add()
		animation.select()
		return { group, animation, bone: animation.getBoneAnimator(group) }
	}
	function pressKey(which, code, modifiers = {}) {
		for (const type of ['keydown', 'keyup']) {
			document.activeElement.dispatchEvent(new KeyboardEvent(type, {
				key: code === 'Space' ? ' ' : code, code, which, keyCode: which, bubbles: true, cancelable: true, ...modifiers
			}))
		}
	}
	return { check, near, createProject, createAnimation, pressKey }
}
