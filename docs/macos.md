# Local macOS app

With dependencies installed, quit iolobench and run `npm run install-macos-dev` for both first install and upgrades. It manages `~/Applications/iolobench.app` and `~/.local/bin/iolobench`. Make sure `~/.local/bin` is on your shell's `PATH`. Run `iolobench start` from any directory to open the app or bring the running instance to the front. You can also search for **iolobench** in os4 Launcher or open the app in Finder. macOS launches it on demand, independently of a terminal.

The app runs the existing Electron renderer build on each launch using the absolute Node path recorded during setup. It then loads the Electron main process and renderer from this checkout. After editing code, choose **iolobench → Restart** or run `iolobench restart` from any directory. The CLI opens the app if it is closed. A running instance handles the request and prompts for unsaved work as each window closes. Cancel stops the restart and keeps that window open. Earlier windows may already have closed. The CLI reports a pending save decision and waits up to about a minute. Success means the newly launched renderer reported ready, with its process ID. Cancellation, startup failure or timeout returns a nonzero status. A timeout stops only the CLI wait. A pending decision still belongs to the user and completing it can still restart the app. Never send another restart automatically.

Use **iolobench → Show Logs**, `iolobench logs`, or `tail -f ~/Library/Logs/iolobench/main.log` for build, main-process, and renderer output. The installed app uses its own settings and backups in `~/Library/Application Support/iolobench`. The existing `npm run dev` watch workflow still uses its terminal-launched app and previous profile. Use one build workflow at a time because the watch, web, and installed app builds write the same `dist/bundle.js`.

The installed entry queues restart requests during the build until the first renderer reports loaded. Repeated requests share a close sequence. The main process rotates `main.log` at 2 MiB and retains `main.log.1`. Rerun the installer after changing Electron, Node, the CLI, the copied entry or its lifecycle helper. Ordinary source edits only need a restart.

Use normal macOS Quit (⌘Q) to stop the app. Leave any save decision to the user. Never force quit or reload to apply changes. Run `npm run check -- desktop` to exercise native Quit and window close in a disposable profile.

Run `node --test scripts/mac_lifecycle.test.mjs` for isolated startup, rollback and log checks. For installed verification use disposable windows, request restart while building, cancel the second window’s close prompt and verify that it stays open. Retry and confirm one replacement in the log.

## Project files

The [local installer](../scripts/dev_electron.js) registers the installed app as an editor for `.bbmodel` with Launch Services. The type `local.iolobench.bbmodel` uses [the project icon](../build/bbmodel.icns) compiled from [the glossy lute artwork](../icons/file_icon.png). The terminal development app makes no file claim. Reinstall after changing these resources or declarations. The installer leaves explicit Open With preferences alone. If needed, select a project in Finder, choose Get Info → Open with → iolobench → Change All. File managers that draw their own extension badges can still show those badges.

The original PNG is 1312 × 1199. For the macOS icon set, crop a 976 × 976 square starting at (160, 102) to keep the rounded tile and a narrow glow. Render each 16, 32, 128, 256 and 512 point size at 1× and 2× directly from that crop with Lanczos resampling. Compile the resulting icon set with `iconutil -c icns bbmodel.iconset -o build/bbmodel.icns`.

## Local signing

The installer copies the Electron runtime from `node_modules`, adds the icon, sets bundle ID `local.iolobench`, and signs the finished bundle ad hoc. To check it, run `codesign --verify --deep --strict --verbose=1 ~/Applications/iolobench.app`. The working source and build output are outside the bundle's signature seal, so editing them or restarting the app requires no signing. A Finder rename of the outer `.app` directory does not change the embedded identity, but the CLI expects the installed path. Changes to the bundle's executable, metadata, or sealed resources require signing the bundle again. Ad hoc identity is tied to the signed code, so macOS privacy permissions may need to be granted again after a bundle change. The new bundle has its own permissions independently of Blockbench.

The [installer](../scripts/mac_install.mjs) verifies the signed replacement, keeps the old app until the CLI swap succeeds and rolls back on failure. It preserves settings, projects, backups and logs. It refuses another checkout’s app, an unrecognized CLI or a running instance. No manual move is needed for a same-checkout upgrade.
