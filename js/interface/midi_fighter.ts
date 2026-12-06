import { BarItems } from './actions';
import { Dialog } from './dialog';
import { BARS } from './toolbars';

// Spectra pad notes captured on this unit, top left to bottom right.
const note_on = 0x92;
const note_off = 0x82;
const pads = new Map([
	[48, 'undo'], [49, 'redo'], [50, 'delete'], [51, 'export_over'],
	[44, 'object'], [45, 'face'], [46, 'edge'], [47, 'vertex'],
	[40, 'move_tool'], [41, 'resize_tool'], [42, 'rotate_tool'], [43, null],
	[36, null], [37, null], [38, 'cancel'], [39, 'confirm'],
]);
const selection_modes = ['object', 'face', 'edge', 'vertex'];
const tools = ['move_tool', 'resize_tool', 'rotate_tool'];
const edit_actions = ['undo', 'redo', 'delete', 'export_over'];

// The legacy Spectra LED palette verified on the connected unit.
const led = {
	off: 1,
	red: 13,
	green: 61,
	amber: 25,
	dim_amber: 31,
	blue: 85,
	dim_blue: 91,
	purple: 97,
	dim_purple: 103,
};

// Temporary diagnostics while the prototype is being tested on hardware.
const log_messages = true;

function isSpectra(port: MIDIPort) {
	return port.state === 'connected' && /^midi\s*fighter spectra$/i.test(port.name ?? '');
}

function dialogButton(dialog: Dialog, action: 'confirm' | 'cancel') {
	return dialog?.object?.querySelector<HTMLButtonElement>(`.button_bar button.${action}_btn:not(:disabled)`);
}

/** @internal */
export async function initializeMidiFighter() {
	if (!navigator.requestMIDIAccess) return;

	let midi: MIDIAccess;
	try {
		midi = await navigator.requestMIDIAccess({sysex: false});
	} catch (error) {
		console.warn('[MIDI Fighter] MIDI access unavailable', error);
		return;
	}

	let input: MIDIInput;
	let output: MIDIOutput;
	let led_timer: number;
	const held = new Set<number>();
	const flashes = new Map<number, number>();
	const led_colors = new Map<number, number>();

	function getColor(note: number, action: string, dialog: Dialog) {
		if (dialog || open_interface) {
			if (action === 'cancel' && dialogButton(dialog, action)) return led.red;
			if (action === 'confirm' && dialogButton(dialog, action)) return led.green;
			return led.off;
		}
		if (edit_actions.includes(action)) {
			return (flashes.get(note) ?? 0) > performance.now() ? led.amber : led.dim_amber;
		}
		if (selection_modes.includes(action)) {
			return BarItems.selection_mode.value === action ? led.blue : led.dim_blue;
		}
		if (tools.includes(action)) {
			return Toolbox.selected?.id === action ? led.purple : led.dim_purple;
		}
		return led.off;
	}

	function updateLights() {
		if (output?.state !== 'connected' || !document.hasFocus()) return;
		const dialog = Dialog.open;
		try {
			for (const [note, action] of pads) {
				const color = getColor(note, action, dialog);
				if (led_colors.get(note) === color) continue;
				output.send([note_on, note, color]);
				led_colors.set(note, color);
			}
		} catch (error) {
			console.warn('[MIDI Fighter] LED output unavailable', error);
			window.clearInterval(led_timer);
			output = undefined;
			led_colors.clear();
		}
	}

	function releaseLights() {
		flashes.clear();
		try {
			if (output?.state === 'connected') {
				for (const note of led_colors.keys()) {
					// Velocity zero relinquishes host control of the pad color.
					output.send([note_on, note, 0]);
				}
			}
		} catch (error) {
			console.warn('[MIDI Fighter] Could not release LED control', error);
		}
		led_colors.clear();
	}

	function onMessage(event: MIDIMessageEvent) {
		const bytes = event.data;
		if (!bytes?.length) return;
		const [status, note, velocity] = bytes;
		const action = pads.get(note);
		if (log_messages) console.debug('[MIDI Fighter]', Array.from(bytes), action ?? 'unassigned');
		if (bytes.length !== 3 || !pads.has(note)) return;
		if (status === note_off || (status === note_on && velocity === 0)) {
			held.delete(note);
			return;
		}
		if (status !== note_on || held.has(note)) return;
		held.add(note);
		if (!action || !document.hasFocus()) return;

		const dialog = Dialog.open;
		if (dialog) {
			if (action === 'confirm' || action === 'cancel') {
				const button = dialogButton(dialog, action);
				if (button && action === 'confirm' && dialog.object.contains(document.activeElement)) {
					(document.activeElement as HTMLElement).blur();
				}
				if (Dialog.open === dialog) button?.click();
			}
		} else if (!open_interface) {
			if (edit_actions.includes(action) || tools.includes(action)) {
				BarItems[action].trigger();
				if (edit_actions.includes(action)) flashes.set(note, performance.now() + 150);
			} else if (selection_modes.includes(action)) {
				const selection = BarItems.selection_mode;
				if (BARS.condition(selection.condition, selection)) selection.change(action);
			}
		}
		updateLights();
	}

	function refreshPorts() {
		const next_input = Array.from(midi.inputs.values()).find(isSpectra);
		const next_output = next_input && Array.from(midi.outputs.values()).find(isSpectra);
		if (input !== next_input) {
			if (input) input.onmidimessage = null;
			input = next_input;
			held.clear();
			flashes.clear();
			if (input) input.onmidimessage = onMessage;
			console.info('[MIDI Fighter]', input ? 'Connected to ' + input.name : 'Disconnected');
		}
		if (output !== next_output) {
			releaseLights();
			window.clearInterval(led_timer);
			output = next_output;
			if (output) {
				updateLights();
				// Read the same state regardless of how a tool, selection mode or dialog was changed.
				led_timer = window.setInterval(updateLights, 50);
			}
		}
	}

	window.addEventListener('focus', updateLights);
	window.addEventListener('blur', releaseLights);
	window.addEventListener('pagehide', releaseLights);
	midi.addEventListener('statechange', refreshPorts);
	refreshPorts();
}
