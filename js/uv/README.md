# UV editor

| Task | Source and symbols | Smoke cases |
|---|---|---|
| Selected island orientation | [mesh_orientation.js](mesh_orientation.js) → `orientationMarkers`, `renderOrientation` | `uv-orientation` |
| Face selection | [uv.js](uv.js) → `UVEditor.getMappableElements`, `getSelectedFaces`, `loadData` | `uv-resize` |
| Generate UV Layout | [uv.js](uv.js) → selection hint, [mesh_layout.js](mesh_layout.js) → `canGenerateUVLayout`, `generateUVLayout`, [island rules](mesh_islands.js) | `uv-layout` |
| Fit UV to Geometry | [mesh_fit.js](mesh_fit.js) → `singleUVQuad`, `fitUVToGeometry` | `uv-mesh` |
| Mesh face dragging | [mesh_uv.js](mesh_uv.js) → `dragMeshFaces`, `dragMeshUV` | `uv-mesh` |
| Mesh artwork and session history | [mesh_artwork.js](mesh_artwork.js) → `prepareArtwork`, `displayArtwork`, `setupArtworkUndo` | `uv-mesh` |
| Off-sheet navigation | [uv.js](uv.js) → `extendMeshWorkspace`, `getFrameMargin` | `uv-mesh` |
| Mesh resize handles | [mesh_uv.js](mesh_uv.js) → `resizeMeshUV` | `uv-mesh` |
| Mesh rotation | [mesh_uv.js](mesh_uv.js) → `meshTurn`, `dragMeshTurn`, `startMeshTurn`, `turnMeshUV` | `uv-mesh` |
| Panel gestures | [uv.js](uv.js) → `drag`, `resizeFace`, `scaleFaces`, `dragVertices` | `uv-resize` |
| Logical units per frame pixel | [mesh_coordinates.js](mesh_coordinates.js) → `uvPixelSize` | `uv-mesh`, `uv-layout` |
| Logical resolution | [uv_size.ts](uv_size.ts) and optional coordinate scaling | Manual |

The editor holds display and gesture state. UV values live on faces or box-UV elements, mesh face and vertex selection live in the project, and non-mesh face selection can use the editor's UUID-keyed map. Textures supply logical dimensions and image pixels. Keep logical coordinates, panel pixels and texture pixels distinct. Some commands also move bitmap data and require bitmap undo. See [UV coordinates and textures](../../docs/architecture/uv-and-textures.md).

- The UV editor uses `resizeFace` for cube face edges and corners, and `scaleFaces` for the cube selection scale handle. Mesh handles sit outside the selection so vertices remain individually editable.
