module.exports = async function ({ createProject, check, near }) {
	createProject()
	const snap = event => TransformerModule.prototype.snapRotation.call({previous_angle: 0, rotation_delta: 0}, 33, event)
	near(getRotationInterval({shiftKey: true}), 22.5, 'numeric shift')
	near(snap({shiftKey: true}), 45, 'drag shift')
	near(snap({}), 32.5, 'normal drag')
	const spatial = getSpatialInterval()
	const option = new Keybind({key: 65, alt: true})
	const key = {which: 65, altKey: false, ctrlKey: false, shiftKey: false, metaKey: false}
	check(!option.isTriggered(key), 'plain key without Option')
	Pressing.midi_alt = true
	check(option.isTriggered(key) && !Pressing.alt && !Pressing.overrides.alt, 'pad 15 supplies Option independently')
	Pressing.midi_precision = true
	check(Pressing.isAlt(key) && Pressing.isMultiSelect(key), 'both pads held')
	Pressing.midi_alt = false
	check(!option.isTriggered(key) && option.isTriggered({...key, altKey: true}), 'keyboard Option after pad release')
	Pressing.overrides.alt = true
	check(option.isTriggered(key), 'touch Option')
	Pressing.overrides.alt = false
	check(Pressing.isMultiSelect({}) && !Pressing.isMultiSelect(), 'pad requires a selection event')
	near(getSpatialInterval(), spatial, 'programmatic snapping')
	near(getSpatialInterval({}), getSpatialInterval({ctrlOrCmd: true}), 'pad spatial')
	near(getRotationInterval({}), 1, 'pad fine')
	near(snap({}), 33, 'pad drag')
	near(getRotationInterval({shiftKey: true}), 0.25, 'pad shift')
	Pressing.midi_precision = false
	check(!Pressing.isMultiSelect({}) && Pressing.isMultiSelect({ctrlOrCmd: true}), 'released pad')
	near(snap({ctrlOrCmd: true}), 33, 'keyboard fine drag')
	Pressing.overrides.ctrl = true
	near(getRotationInterval({}), 1, 'touch fine')
	Format.rotation_snap = true
	near(snap({shiftKey: true}), 22.5, 'forced format')
}
