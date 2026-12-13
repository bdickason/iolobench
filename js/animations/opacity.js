// Sample only existing opacity tracks. Calling getBoneAnimator for every node
// would create tracks for unanimated elements. Layer deltas use the saved base.
export function stackOpacity(animations, controller_blend_values) {
	for (const animation of animations) {
		if (animation.loop == 'once' && animation.length && Timeline.time > animation.length) continue;
		let weight;
		for (const uuid in animation.animators) {
			const track = animation.animators[uuid];
			if (!track.opacity?.length || track.muted.opacity) continue;
			const node = OutlinerNode.uuids[uuid];
			if (!node?.mesh || node.opacity == null) continue;
			Animator.MolangParser.context.animation = animation;
			if (weight == null) {
				weight = animation.blend_weight ? Math.max(0, Animator.MolangParser.parse(animation.blend_weight)) : 1;
				weight *= controller_blend_values[animation.uuid] ?? 1;
			}
			const value = Math.clamp(track.interpolate('opacity'), 0, 100);
			const base = node.opacity;
			const previous = animation.override ? base : node.mesh.previewOpacity ?? base;
			node.mesh.previewOpacity = Math.clamp(previous + (value - base) * weight, 0, 100);
		}
	}
}
