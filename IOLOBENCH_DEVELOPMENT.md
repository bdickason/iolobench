# iolobench development

## Local validation

Run from the checkout with dependencies installed. Use one command at a time because both builds write `dist/bundle.js`. Stop competing build watchers before testing.

| Scope | Command |
|---|---|
| Working changes, including staged and untracked files | `npm run check` |
| All local checks, web then Electron, all smoke cases | `npm run check:full` |
| Documentation links, anchors, commands and case names | `npm run check:docs` or `npm run check -- docs` with whitespace |
| Focused renderer checks | `npm run check -- animation`, `npm run check -- transform`, `npm run check -- keyboard` or `npm run check -- forms` |
| Types only | `./node_modules/.bin/tsc --noEmit --pretty false` |
| Manual UI | `npm run dev` (Electron) or `npm run serve` (web) |

The [check runner](scripts/check-iolobench.cjs) includes whitespace and documentation checks. Explicit scopes replace file selection. Unknown source changes run the full suite. Failure output includes a temporary log path. For desktop lifecycle, hardware, and gestures outside the smoke cases, use the [manual checks](docs/fork.md#reconciliation-map) and [macOS guide](docs/macos.md).

## Renderer tests

For direct runs use `npm run build-electron` after source changes or a web build, then `npm run smoke:iolobench` or `npm run smoke:iolobench -- angle edge-width`. The check runner rebuilds automatically.

Copy a [case](scripts/smoke/cadence.cjs), register its basename in the relevant [scope](scripts/smoke/cases.cjs), and add it to the owning source router. The [runner](scripts/smoke/run.cjs) creates and removes a fresh temporary profile per case. The [test main process](scripts/smoke/main.cjs) loads a hidden window, blocks HTTP(S) and skips installed startup and menus. Cases and [helpers](scripts/smoke/helpers.cjs) execute in the renderer as serialized functions without module closures. Throw on failure. Use only trusted code because tests have Node access outside the sandbox.

`npm run generate-docs` cleans and regenerates `docs/reference/`. Keep hand-written walkthroughs in `docs/architecture/`.
