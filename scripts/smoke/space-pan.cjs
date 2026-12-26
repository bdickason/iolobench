module.exports = async function ({createProject, check, near}) {
	createProject()
	BarItems.move_tool.select()
	const {canvas, controls, camera} = main_preview
	const rect = canvas.getBoundingClientRect()
	function move(dx) {
		const pos = {clientX: rect.left + rect.width / 2 + dx, clientY: rect.top + rect.height / 2, bubbles: true}
		canvas.dispatchEvent(new PointerEvent('pointermove', pos))
		canvas.dispatchEvent(new MouseEvent('mousemove', pos))
	}
	function space(type, repeat = false) {
		document.activeElement.dispatchEvent(new KeyboardEvent(type, {
			key: ' ', code: 'Space', which: 32, keyCode: 32, bubbles: true, cancelable: true, repeat
		}))
	}
	move(0)
	const start = controls.target.clone()
	const offset = camera.position.clone().sub(start)
	space('keydown')
	move(10)
	check(!controls.target.equals(start), 'Space did not pan')
	space('keydown', true)
	move(20)
	space('keyup')
	near(camera.position.clone().sub(controls.target).distanceTo(offset), 0, 'Camera rotated')
	check(Toolbox.selected === BarItems.move_tool, 'Space swapped tools')
	const end = controls.target.clone()
	move(30)
	check(controls.target.equals(end) && !PointerTarget.active, 'Pan continued after release')
	space('keydown')
	window.dispatchEvent(new Event('blur'))
	move(40)
	check(controls.target.equals(end) && !PointerTarget.active, 'Pan continued after blur')
	return 'Edit Space pan, release and blur passed'
}
