module.exports = async function ({ createProject, pressKey }) {
	createProject()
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
		pressKey(which, key)
		if (!Cube.all.includes(cube)) throw Error('deleted in input')
		input.remove()
		pressKey(which, key)
		if (Cube.all.includes(cube)) throw Error(key + ' failed')
		results.push(key + ' passed including focus')
	}
	return results
}
