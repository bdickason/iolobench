# Animation

| Task | Source and symbols | Smoke cases |
|---|---|---|
| Playback and keys | [timeline.js](timeline.js) → `restart_animation`, `addKeyframeAtPointer`, `add_marker` | `restart-animation`, `timeline` |
| Tracks and curves | [timeline_animators.js](timeline_animators.js) → `createKeyframe`, [keyframe.js](keyframe.js) → `Keyframe` | `opacity`, `cadence` |
| Pose sampling | [animation.js](animation.js) → `cadenceRates`, [animation_mode.js](animation_mode.js) → `Animator.preview`, `stackAnimations`, `stackPoses` | `cadence` |
| Opacity | [opacity.js](opacity.js) → `stackOpacity`, [preview](../preview/opacity.js) → `updateOpacity` | `opacity`, `opacity-blend` |
| Motion trails | [Preview](../preview/preview.ts) → `toggle_motion_trails`, [setting](../interface/setup_settings.js), `Animator.showMotionTrail` | `motion-trails` |
| Gizmo | [animation_transform.js](animation_transform.js) → `snapRotation` (shared snapping) | `angle`, `modifiers` |

Projects own animations and controllers. The timeline binds to the selected animation. See [mode state](../../docs/architecture/runtime-and-projects.md#mode-specific-state) and [IO contracts](animation_codec.ts).

- Shift+Space starts at zero even before a custom Hold range. Preserve the end and later loops.
- Regular lane time zero is 8 px from the left edge. The bounding rectangle includes horizontal scroll. Marker properties use `Dialog.onOpen` to focus the name after default focus.
- Only poses use cadence. Effects, editing and export keep continuous time. Clear the previous trail before resolving the new target.
- [Opacity](../../docs/architecture/runtime-and-projects.md#opacity) uses the keyframe's `x` slot. Groups use `BoneAnimator`. Cubes and meshes get lazy `OpacityAnimator` tracks.
