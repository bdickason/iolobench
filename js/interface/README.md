# Interface and input

[actions.ts](actions.ts) defines actions, tools and `BarItems`. [toolbars.ts](toolbars.ts) owns `BARS`, registration and toolbar layout, and [main_tools.ts](main_tools.ts) defines core tools and navigation keybinds. [keyboard.js](keyboard.js) dispatches primary and secondary shortcuts according to input context. Look for feature-specific actions beside the owner code.

[panels.ts](panels.ts) manages panel layout and lifecycle. [dialog.ts](dialog.ts), [form.ts](form.ts) and [interface.js](interface.js) implement dialog flow, form controls and numeric inputs. [pointer_target.ts](pointer_target.ts) arbitrates pointer interactions such as painting and transforms. [midi_fighter.ts](midi_fighter.ts) feeds the same command and dialog entry points from the desktop controller.

The interface owns registry, focus and interaction state. Project data mutations remain in feature callbacks. Respect action conditions and editable text focus when routing new input. See [runtime and projects](../../docs/architecture/runtime-and-projects.md).
