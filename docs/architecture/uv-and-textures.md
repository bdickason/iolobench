# UV coordinates and textures

## Coordinate spaces

| Space | Meaning in the editor |
| --- | --- |
| Model geometry | Mesh positions are element-local 3D coordinates. A vertex key identifies a shared position. Face-local UVs can split at that vertex without splitting the geometry. |
| Logical UV | Mesh faces store two numbers per corner. Cube faces use `[u1, v1, u2, v2]` and a rotation. Box UV derives those rectangles from cube dimensions and the offset. The UV editor uses its active texture's logical dimensions, with project dimensions as a fallback. |
| Render UV | Mesh `updateUV` divides U and V by logical dimensions, applies frame offset and vertical packing for animated textures, then flips V for Three.js. In UV view mode it uses project dimensions. Cube `updateUV` performs its own UV rotation, frame and box-UV handling. |
| Bitmap pixels | `Texture.width` and `height` describe the image, and `display_height` is one animation frame high. Per-frame logical coordinates can be converted to pixel distances using `width / getUVWidth()` and `display_height / getUVHeight()`. The full image height is used when converting a render UV that already includes frame packing. |
| Panel coordinates | The UV panel projects logical UVs or image pixels into a zoomed, scrollable surface. Paint pointer coordinates and edit drag offsets are computed separately. |

[Mesh UV buffer](../../js/outliner/types/mesh.js), [Cube UV buffer](../../js/outliner/types/cube.js), [Texture dimensions](../../js/texturing/textures.js), [UV editor](../../js/uv/uv.js), [Paint coordinate conversion](../../js/texturing/painter.js)

A mesh corner at logical UV `[4, 8]` on a 16 × 16 logical domain maps to render UV `[0.25, 0.5]` for a static texture. A 64 × 64 bitmap then samples at pixel `[16, 32]`. For a two-frame 64 × 128 strip on the second frame, the render UV is `[0.25, 0.25]` and the sampled pixel is `[16, 96]`. The stored corner stays `[4, 8]` throughout. [Mesh.updateUV](../../js/outliner/types/mesh.js), [Painter.getCanvasToolPixelCoords](../../js/texturing/painter.js)

## Texture and island lookup

`Face.getTexture` checks the `get_face_texture` plugin event, the applicable parent-group texture, and format-controlled default texture rules before resolving a stored UUID against `Texture.all`. A `null` face can disable sampling, while `false` can still resolve a default texture. Check the order of these branches when changing texture assignment. Face materials, UV normalization, paint targeting and file serialization each consume this lookup. [Face](../../js/outliner/abstract/face.ts), [Mesh face materials](../../js/outliner/types/mesh.js), [Native project codec](../../js/formats/bbmodel.js)

`MeshFace.getUVIsland` derives membership from geometry adjacency and UV continuity alone. It compares both endpoints' UV pairs within a tolerance of 0.2 UV units. The painter calls it with a depth cap of 48 and can filter the result by selected faces. Texture template generation grows its own face groups and reads seam markers. A `divide` seam stops growth across an edge, while `join` bypasses the regular angle checks. [MeshFace](../../js/outliner/types/mesh.js), [Painter](../../js/texturing/painter.js), [Texture generator](../../js/texturing/texture_generator.js)

## Fitting an isolated mesh quad

**UV → Fit UV to Geometry** runs on request for a single planar quad with its own UV island. [fitUVToGeometry](../../js/uv/mesh_uv.js) projects the surface into a basis along its longest boundary edge. The two corresponding UV endpoints fix position, angle and scale. Signed UV area preserves mirroring. It checks the entire candidate against the logical canvas before starting a face-only undo edit. The resulting corners are ordinary saved UVs. Geometry changes never trigger a refit.

## Moving mesh artwork

An image-editor tab can leave a saved `sync_to_project` ID behind. [`Texture.getSyncTarget`](../../js/texturing/textures.js) checks for the matching texture in an open project. Only an active sync blocks artwork transfer. A stale ID leaves the usual pixel ownership checks in effect.

[`dragFace`](../../js/uv/uv.js) retains click selection and sends mesh drags to [`dragMeshFaces`](../../js/uv/mesh_uv.js). Mesh selections remember their own Move Texture with UV preference, initially on. Alt or Option at pointer down requests UV only. For one static unlayered texture, `prepareArtwork` uses the selected occupation masks and checks other faces on the same texture, including hidden elements. It tests each destination against the starting image. Overlap with the source is safe. Release restores the preview first, then commits a valid movement as one UV and bitmap edit. A canceled, blocked or zero displacement opens no edit.

Movement snaps the displacement on each axis using the displayed frame's bitmap dimensions and logical UV size. Ctrl or Cmd slows new pointer movement by the configured fine grid ratio. UV-only moves also reduce their step. Releasing the modifier continues from the last applied displacement, including any fractional offset.

## Trace resizing selected UV coordinates

For meshes, [`resizeMeshUV`](../../js/uv/mesh_uv.js) anchors the opposite side or corner of the starting selection bounds. It transforms every selected corner from one snapshot so shared edges stay joined. Sides affect one axis. Shift on a corner projects onto the starting diagonal and snaps the longer pixel dimension. Ctrl or Cmd allows fine adjustment. The drawing stays in place.

For cube-style selections the original paths apply.

1. The UV panel routes cube-style face edges and corners to `resizeFace` and the selection scale handle to `scaleFaces`. Both start a `{elements, uv_only: true}` edit over mappable elements. `UVEditor.getSelectedFaces` delegates mesh selection to the element and uses the editor's element-keyed face map for selectable face types without their own method. [UV editor](../../js/uv/uv.js)
2. The shared `drag` method converts pointer movement and scroll delta into snapped offsets. `resizeFace` tracks the opposite corner as an anchor and maps the dragged edge correctly when UV bounds are reversed. Shift applies proportional scaling from the original dimensions. This path clamps to the logical domain when `isUVClamped` reports limited wrapping. [UV editor](../../js/uv/uv.js)
3. `scaleFaces` captures original coordinates and scales from the selection bounds' minimum corner. For cube faces it writes both rectangle endpoints. For mesh faces it scales every UV entry on each selected face. Shift derives the Y displacement from the X displacement and original bounds. Individual corner movement instead follows `dragVertices` and its vertex-selection checks. [UV editor](../../js/uv/uv.js)
4. On a changed drag, the shared helper reloads panel data and asks `Canvas.updateView` for a UV update. Release disables auto UV as applicable and finishes the undo entry. A click without drag cancels the pending edit. These resize and scale paths edit UV data. Moving pixels along with UVs uses separate branches such as `dragFace` with `move_texture_with_uv`, where bitmap state also enters undo. [UV editor](../../js/uv/uv.js), [Canvas](../../js/preview/canvas.js), [Undo and redo](undo-and-redo.md)

Logical resolution is edited separately by `UVSizeUtil.editUVSizeDialog`. It updates project or per-texture dimensions and can rescale the affected UV data, with an additional option to scale geometry. Per-texture filtering resolves each face's texture. `adjustElementUVToResolution` multiplies mesh UV pairs and face rectangles, while box UV scales its offset with integer rounding. [UV size utility](../../js/uv/uv_size.ts)

## Turning a mesh selection

The rotation handle, relative degree input and quarter-turn commands use [`meshTurn`](../../js/uv/mesh_uv.js) around the starting logical bounding box center. Positive angles turn clockwise. Shift snaps the handle to 15° and Ctrl or Cmd slows it. The input previews the entered angle from the same starting corners until Enter or blur commits it. Escape cancels either preview. A turn beyond a limited sheet is rejected as a whole. All three paths leave pixels in place.

## Open questions for a UV redesign

- How should the editor handle a multi-selection spanning textures with different logical dimensions? The panel uses one displayed texture for sizing while preview UVs resolve dimensions per face. The resulting interaction across mixed-texture selections needs runtime verification. [UV editor](../../js/uv/uv.js), [Mesh preview](../../js/outliner/types/mesh.js)
- Should a stroke crossing a UV-continuous edge between two texture assignments interpolate across the boundary? The brush path uses island membership and checks for new paint targets separately. Confirm how mixed texture dimensions and material mode affect that path. [MeshFace](../../js/outliner/types/mesh.js), [Painter](../../js/texturing/painter.js)
- Is the optional rescaling in `adjustProjectResolution` part of the supported plugin surface? Its in-tree image-load caller omits `modify_uv`. If an external caller enables it, the helper can visit mesh UVs even though its undo snapshot declares `Cube.all`. [UV size utility](../../js/uv/uv_size.ts), [Texture load](../../js/texturing/textures.js)
