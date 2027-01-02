// One feature per smoke case. Only explicitly registered cases can run with Node access.
const runtime = 'runtime-and-projects#'
const selection = 'selection-and-transforms#'
const uv = 'uv-and-textures#'
const keyboard = runtime + 'forms-and-shortcuts'
const timeline = runtime + 'timeline-commands'
const pick = selection + 'from-viewport-pick-to-selection'
const opacity = ['js/animations/opacity.js', 'js/preview/opacity.js']
const uvEditor = ['js/uv/uv.js', 'css/panels.css']
const features = new Map()
function register(name, scopes, source, integration, section, environment = 'renderer') {
	if (features.has(name) || !['main', 'renderer'].includes(environment)) throw Error('Invalid smoke registration: ' + name)
	features.set(name, {scopes: scopes.split(' '), source, integration, sections: [section].flat(), environment})
}

register('unsaved-work', 'desktop', ['scripts/mac_lifecycle.mjs', 'js/io/project_save.ts'],
	['scripts/mac_dev_entry.mjs', 'scripts/iolobench', 'electron/main.js', 'js/desktop.ts', 'js/io/project.ts', 'js/auto_backup.ts'], runtime + 'quit-and-restart', 'main')
register('gltf-save', 'desktop', ['js/io/project_save.ts'],
	['js/interface/menu_bar.ts', 'js/io/project.ts', 'js/formats/bbmodel.js', 'js/formats/standards/gltf.js'], runtime + 'export-gltf-on-save', 'main')
register('opacity', 'animation', [...opacity, 'js/animations/opacity_export.js'],
	['js/outliner/element_panel.ts', 'js/animations/keyframe.js', 'js/animations/timeline_animators.js', 'js/texturing/textures.js',
	'js/formats/bbmodel.js', 'js/formats/bedrock/bedrock_animation.js', 'js/formats/java/modded_entity.ts'], runtime + 'opacity')
register('opacity-blend', 'animation', opacity, ['js/animations/animation_mode.js'], runtime + 'opacity')
register('cadence', 'animation', ['js/animations/animation.js'], ['js/animations/animation_mode.js'], runtime + 'mode-specific-state')
register('restart-animation', 'animation keyboard', ['js/animations/timeline.js'], ['js/interface/keyboard.js'], timeline)
register('motion-trails', 'animation', ['js/preview/preview.ts'], ['js/animations/timeline.js', 'js/interface/setup_settings.js'], timeline)
register('timeline', 'animation', ['js/animations/timeline.js'], ['js/animations/timeline_animators.js'], timeline)
register('angle', 'transform', ['js/modeling/transform.js', 'js/modeling/transform/transform_modules.ts'],
	['js/modeling/transform/edit_transform.js', 'js/animations/animation_transform.js'], selection + 'rotation-snapping')
register('edge-width', 'transform', ['js/outliner/types/mesh.js'], ['js/preview/preview.ts'], selection + 'selected-edge-width')
register('group-selection', 'transform', ['js/outliner/types/group.js'], ['js/outliner/outliner.js', 'js/misc.js'], pick)
register('modifiers', 'transform', ['js/interface/midi_fighter.ts'],
	['js/desktop.ts', 'js/interface/keyboard.js', 'js/misc.js', 'js/modeling/transform.js', 'js/modeling/transform/transform_modules.ts'], selection + 'selection-modifiers')
register('pickers', 'transform', ['js/modeling/transform/transform_gizmo.js'], ['js/preview/preview.ts'], pick)
register('uv-resize', 'transform uv', ['js/uv/uv.js'], ['js/modeling/transform.js'], uv + 'trace-resizing-selected-uv-coordinates')
register('uv-mesh', 'transform uv', ['js/uv/mesh_uv.js', 'js/uv/mesh_artwork.js', 'js/uv/mesh_fit.js', 'js/uv/mesh_coordinates.js'],
	[...uvEditor, 'js/texturing/textures.js', 'js/outliner/types/mesh.js'], [uv + 'moving-mesh-artwork', uv + 'fitting-an-isolated-mesh-quad', uv + 'turning-a-mesh-selection'])
register('uv-orientation', 'transform uv', ['js/uv/mesh_orientation.js'],
	[...uvEditor, 'js/preview/preview.ts', 'js/outliner/types/mesh.js'], uv + 'reading-mesh-orientation')
register('uv-layout', 'transform uv', ['js/uv/mesh_layout.js', 'js/uv/mesh_islands.js', 'js/uv/mesh_coordinates.js'],
	[...uvEditor, 'js/texturing/texture_generator.js', 'js/outliner/types/mesh.js'], uv + 'generating-a-mesh-layout')
register('forms', 'forms', ['js/modeling/mesh/add_mesh.ts'], ['js/interface/form.ts', 'js/interface/interface.js', 'css/dialogs.css'], keyboard)
register('space-pan', 'keyboard', ['js/interface/keyboard.js'], ['js/preview/OrbitControls.js', 'js/preview/preview.ts'], selection + 'rename-and-space-pan')
register('delete', 'keyboard', ['js/interface/shared_actions.ts'], ['js/interface/actions.ts', 'js/interface/keyboard.js'], keyboard)
register('rename', 'keyboard', ['js/outliner/outliner.js'], ['js/interface/keyboard.js', 'js/interface/shared_actions.ts'], selection + 'rename-and-space-pan')

const groups = Object.create(null)
for (const [name, feature] of features) {
	for (const scope of feature.scopes) (groups[scope] ??= []).push(name)
}
module.exports = {features, groups}
