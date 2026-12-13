module.exports = async function ({ createProject, check, near }) {
	createProject()
	BarItems.add_mesh.trigger()
	const dialog = Dialog.open
	const radio = document.querySelector('#add_primitive .form_icon_radio input[value="plane"]')
	check(radio?.labels[0]?.offsetWidth, 'plane icon')
	radio.labels[0].click()
	check(dialog.getFormResult().shape === 'plane', 'radio value')
	const slider = document.querySelector('#add_primitive .numeric_input_slider')
	const {left, width} = slider.getBoundingClientRect()
	const step = fraction => slider.dispatchEvent(new MouseEvent('click', {clientX: left + width * fraction, bubbles: true}))
	const start = dialog.getFormResult().diameter
	step(0.75)
	near(dialog.getFormResult().diameter, start + 1, 'right step')
	step(0.25)
	near(dialog.getFormResult().diameter, start, 'left step')
	dialog.confirm()
	check(Mesh.all.length === 1 && Object.keys(Mesh.all[0].faces).length === 1, 'plane created')
}
