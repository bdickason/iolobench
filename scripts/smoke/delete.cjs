module.exports = async function () {
	newProject('free')
	Dialog.open?.hide()
	const press = (which, key) =>
		document.activeElement.dispatchEvent(
			new KeyboardEvent('keydown', { key, code: key, which, keyCode: which, bubbles: true, cancelable: true })
		)
	const results = []
	for (const [which, key] of [
		[46, 'Delete'],
		[8, 'Backspace'],
	]) {
		const cube = new Cube().init()
		cube.select()
		updateSelection()
		const input = document.createElement('input')
		document.body.append(input)
		input.focus()
		press(which, key)
		if (!Cube.all.includes(cube)) throw Error('deleted in input')
		input.remove()
		press(which, key)
		if (Cube.all.includes(cube)) throw Error(key + ' failed')
		results.push(key + ' passed including focus')
	}
	return results
}
