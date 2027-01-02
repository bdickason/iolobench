# Personal Blockbench Fork (iolobench)

Refer to this fork as 'iolobench' vs the original repo 'blockbench.'

## Permanent safety boundaries

- Git is read-only. Use only `status`, `diff`, `log`, and `show` without external helpers. Never modify `.git`, history, branches, or tags, create commits or pull requests, or push.
- Never deploy, publish, release, upload, or promote software or infrastructure, including through scripts, services, CI/CD, APIs, or connectors. Finish and validate locally, then give the user any exact handoff steps they need.

## Protect open work

Use only normal macOS Quit or `iolobench restart` for a live iolobench session. Never force quit, send termination signals, reload the renderer or bypass the save prompt to pick up changes. Leave Save, Discard and Cancel to the user. If a prompt is pending, canceled or the app stays open, stop the restart attempt. Require the CLI’s `iolobench ready` acknowledgment before reporting a completed restart. A timeout leaves the save decision pending. Never retry automatically. Test shutdown only with disposable profiles.

## Where to start

Start with `npm run context` to list features or `npm run context -- uv-layout` for a known feature. Use `--expanded` for complete router rows and walkthrough text. For other tasks use the [documentation index](IOLOBENCH.md) and read the matching router and walkthrough section. Search for the named symbols in source. Update those documents when behavior, ownership, or entry points change. Use the [local development guide](IOLOBENCH_DEVELOPMENT.md) for the smallest applicable validation check and keep these root instructions short.

## Philosophy

- Preserve what already works well.
- Make small, targeted improvements driven by actual creative friction.
- Prefer existing systems and conventions over new abstractions.
- Keep changes easy to reconcile with upstream.
- Do not proactively refactor or modernize unrelated code.

Keep housekeeping in fork-owned check and smoke tooling. Follow IOLOBENCH_DEVELOPMENT.md
for two-log retention and disposable profiles. Preserve upstream output paths, installed
apps, settings, project files and backups.
