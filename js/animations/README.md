# Animation

[animation.js](animation.js) defines `AnimationItem` and `Animation`, including animator and marker data. [timeline_animators.js](timeline_animators.js) owns channel operations such as keyframe creation, [keyframe.js](keyframe.js) defines keyframe state and interpolation, and [timeline.js](timeline.js) owns playhead and lane interactions. Start with `Animator.preview` in [animation_mode.js](animation_mode.js) to trace evaluation to the scene.

Projects own animations and controllers. The timeline binds to selected animation state and manages its UI selection. [animation_transform.js](animation_transform.js) registers a gizmo module that edits keyframes, and [animation_codec.ts](animation_codec.ts) defines animation IO contracts. Check channel, current mode, snapped time and keyframe undo when changing timeline commands. See [runtime and projects](../../docs/architecture/runtime-and-projects.md#mode-specific-state).
