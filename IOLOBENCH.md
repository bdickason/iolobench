# iolobench

The [MIDI Fighter Spectra reference](docs/midi-fighter.md) covers pad positions, menu and dialog states, LEDs and MIDI notes for reuse across apps.

List known features with `npm run context`. Use `npm run context -- uv-orientation` for a focused example or append `--expanded` for complete sections. For other work start with the matching router and relevant walkthrough section. Search source for the named symbol. See [validation](IOLOBENCH_DEVELOPMENT.md), [fork behavior and reconciliation](docs/fork.md) and [local macOS app](docs/macos.md).

| Area | Source routers | Architecture walkthrough |
| --- | --- | --- |
| Startup, commands, and active project | [Renderer](js/README.md), [Interface](js/interface/README.md), [Project and IO](js/io/README.md), [Formats](js/formats/README.md) | [Runtime and projects](docs/architecture/runtime-and-projects.md) |
| Geometry and topology | [Outliner](js/outliner/README.md), [Modeling](js/modeling/README.md), [Mesh tools](js/modeling/mesh/README.md) | [Geometry and topology](docs/architecture/geometry.md) |
| UVs and texture assignment | [UV editor](js/uv/README.md), [Outliner](js/outliner/README.md), [Textures](js/texturing/README.md) | [UV coordinates and textures](docs/architecture/uv-and-textures.md) |
| Texture painting | [Textures](js/texturing/README.md), [Viewport](js/preview/README.md), [UV editor](js/uv/README.md) | [Texture painting](docs/architecture/painting.md) |
| Selection and transforms | [Viewport](js/preview/README.md), [Outliner](js/outliner/README.md), [Transform tools](js/modeling/transform/README.md) | [Selection and transforms](docs/architecture/selection-and-transforms.md) |
| Undo and redo | [Renderer](js/README.md), [Project and IO](js/io/README.md) | [Undo and redo](docs/architecture/undo-and-redo.md) |
| Animation and timeline | [Animation](js/animations/README.md) | [Runtime and projects](docs/architecture/runtime-and-projects.md#mode-specific-state) |
| Display presets and reference models | [Display mode](js/display_mode/README.md), [Viewport](js/preview/README.md) | [Runtime and projects](docs/architecture/runtime-and-projects.md#mode-specific-state) |
