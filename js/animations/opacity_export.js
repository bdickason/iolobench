// The same track builder feeds glTF, FBX and Collada. Bedrock and Java have
// independent animation writers. None can preserve the native opacity channel.
export function warnOpacityExport(animations, model = false) {
	const hasBaseOpacity = model && (Group.all.some(g => g.opacity < 100) || Outliner.elements.some(e => e.opacity < 100));
	if (!hasBaseOpacity && !animations.some(animation => Object.values(animation.animators).some(a => a.opacity?.length))) return;
	Blockbench.showToastNotification({
		id: 'opacity_export',
		icon: 'warning',
		text: 'message.opacity_export',
	});
}

// Include geometry-only exports and exports with animation disabled. The native
// project codec and third-party codecs have their own persistence contracts.
BARS.defineActions(() => {
	for (const codec of Object.values(Codecs)) {
		if (codec.plugin || ['project', 'image'].includes(codec.id)) continue;
		codec.on('compile', () => warnOpacityExport(Animation.all, true));
	}
});
