// Explicit allowlist. Each case runs with Node access in a separate renderer.
module.exports = {
	desktop: ['unsaved-work', 'gltf-save'],
	animation: ['opacity', 'opacity-blend', 'cadence', 'restart-animation', 'motion-trails', 'timeline'],
	transform: ['angle', 'edge-width', 'group-selection', 'modifiers', 'pickers', 'uv-resize', 'uv-mesh', 'uv-orientation', 'uv-layout'],
	forms: ['forms'],
	keyboard: ['space-pan', 'delete', 'rename', 'restart-animation'],
}
