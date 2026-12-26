// Explicit allowlist. Each case runs with Node access in a separate renderer.
module.exports = {
	desktop: ['unsaved-work'],
	animation: ['opacity', 'opacity-blend', 'cadence', 'restart-animation', 'motion-trails', 'timeline'],
	transform: ['angle', 'edge-width', 'modifiers', 'pickers', 'uv-resize'],
	forms: ['forms'],
	keyboard: ['delete', 'rename', 'restart-animation'],
}
