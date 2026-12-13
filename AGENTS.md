# Personal Blockbench Fork (iolobench)

Refer to this fork as 'iolobench' vs the original repo 'blockbench.'

## Permanent safety boundaries

- Git is read-only. Use only `status`, `diff`, `log`, and `show` without external helpers. Never modify `.git`, history, branches, or tags, create commits or pull requests, or push.
- Never deploy, publish, release, upload, or promote software or infrastructure, including through scripts, services, CI/CD, APIs, or connectors. Finish and validate locally, then give the user any exact handoff steps they need.

## Where to start

Start at the [documentation index](IOLOBENCH.md). Read the matching source router and relevant walkthrough section before changing a subsystem, then search for the named symbols in source. Update those documents when behavior, ownership, or entry points change. Use the [local development guide](IOLOBENCH_DEVELOPMENT.md) for the smallest applicable validation check and keep these root instructions short.

## Philosophy

- Preserve what already works well.
- Make small, targeted improvements driven by actual creative friction.
- Prefer existing systems and conventions over new abstractions.
- Keep changes easy to reconcile with upstream.
- Do not proactively refactor or modernize unrelated code.
