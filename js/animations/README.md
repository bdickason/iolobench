# Animation

[animation.js](animation.js) defines `AnimationItem` and `Animation`, including animator and marker data. [timeline_animators.js](timeline_animators.js) owns channel operations such as keyframe creation, [keyframe.js](keyframe.js) defines keyframe state and interpolation, and [timeline.js](timeline.js) owns playhead and lane interactions. Start with `Animator.preview` in [animation_mode.js](animation_mode.js) to trace evaluation to the scene.

The timeline toolbar reuses the [Motion Trails toggle](../preview/preview.ts) beside Graph Editor. The [setting](../interface/setup_settings.js) attaches or removes the overlay. `Animator.showMotionTrail` clears the previous path before resolving the current target.

The rebindable `restart_animation` action (Shift+Space) starts playback at zero, including the lead-in before a custom range in Hold mode. The range end and subsequent loops are unchanged.

Projects own animations and controllers. The timeline binds to selected animation state and manages its UI selection. [animation_transform.js](animation_transform.js) registers a gizmo module that edits keyframes, and [animation_codec.ts](animation_codec.ts) defines animation IO contracts. Check channel, current mode, snapped time and keyframe undo when changing timeline commands. See [runtime and projects](../../docs/architecture/runtime-and-projects.md#mode-specific-state).

The `cadence` property in [animation.js](animation.js) sets each clip's pose rate. [Animator.stackAnimations](animation_mode.js) enables sampling only during `stackPoses`. Effects, curve editing and external exporters keep their original time. Run `npm run build-electron` then `npm run smoke:iolobench -- cadence` for the [renderer check](../../scripts/smoke/cadence.cjs).

Opacity uses a single percentage in the existing keyframe data point's `x` slot. Groups use `BoneAnimator`, while cubes and meshes get a lazy `OpacityAnimator` with only that channel. `Animator.stackOpacity` samples local values before [preview opacity](../preview/opacity.js) applies the hierarchy. See [opacity](../../docs/architecture/runtime-and-projects.md#opacity) and the [renderer test](../../scripts/smoke/opacity.cjs).
