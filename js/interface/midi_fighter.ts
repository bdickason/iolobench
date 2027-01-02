import { Pressing } from '../misc';
import { BarItems } from './actions';
import { setMidiAlt } from './keyboard';
import { Dialog } from './dialog';
import { BARS } from './toolbars';

// Spectra pad notes captured on this unit, top left to bottom right.
const note_on = 0x92;
const note_off = 0x82;
const pads = new Map([
	[48, 'undo'], [49, 'redo'], [50, 'delete'], [51, 'export_over'],
	[44, 'move_tool'], [45, 'resize_tool'], [46, 'rotate_tool'], [47, null],
	[40, 'object'], [41, 'face'], [42, 'edge'], [43, 'vertex'],
	[36, null], [37, null], [38, 'option'], [39, 'precision'],
]);
const selection_modes = ['object', 'face', 'edge', 'vertex'];
const tools = ['move_tool', 'resize_tool', 'rotate_tool'];

// The legacy Spectra LED palette used by the connected unit.
const led = {
	off: 1,
	red: 13,
	dim_red: 19,
	amber: 25,
	dim_amber: 31,
	green: 61,
	dim_green: 67,
	blue: 85,
	dim_blue: 91,
	purple: 97,
	dim_purple: 103,
};

const edit_action_colors = new Map([
	['undo', {dim: led.dim_amber, bright: led.amber}],
	['redo', {dim: led.dim_amber, bright: led.amber}],
	['delete', {dim: led.dim_red, bright: led.red}],
	['export_over', {dim: led.dim_green, bright: led.green}],
]);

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
			if (action === 'precision' && dialogButton(dialog, 'cancel')) return led.red;
			if (action === 'option' && dialogButton(dialog, 'confirm')) return led.green;
			return led.off;
		}
		if (action === 'option') return Pressing.midi_alt ? led.amber : led.dim_amber;
		if (action === 'precision') return Pressing.midi_precision ? led.amber : led.dim_amber;
		const edit_colors = edit_action_colors.get(action);
		if (edit_colors) {
			return (flashes.get(note) ?? 0) > performance.now() ? edit_colors.bright : edit_colors.dim;
		}
		if (selection_modes.includes(action)) {
			return BarItems.selection_mode.value === action ? led.purple : led.dim_purple;
		}
		if (tools.includes(action)) {
			return Toolbox.selected?.id === action ? led.blue : led.dim_blue;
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

	function turnOffLights() {
		flashes.clear();
		try {
			if (output?.state === 'connected') {
				for (const [note, color] of led_colors) {
					if (color !== led.off) output.send([note_on, note, led.off]);
				}
			}
		} catch (error) {
			console.warn('[MIDI Fighter] Could not turn off LEDs', error);
		}
		led_colors.clear();
	}

	function releasePads() {
		setMidiAlt(false);
		Pressing.midi_precision = false;
		held.clear();
	}

	function onFocusLost() {
		releasePads();
		turnOffLights();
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
			if (action === 'option') setMidiAlt(false);
			if (action === 'precision') Pressing.midi_precision = false;
			updateLights();
			return;
		}
		if (status !== note_on || held.has(note)) return;
		held.add(note);
		if (!action || !document.hasFocus()) return;

		const dialog = Dialog.open;
		if (dialog) {
			if (action === 'option' || action === 'precision') {
				const button = dialogButton(dialog, action === 'precision' ? 'cancel' : 'confirm');
				if (button && action === 'option' && dialog.object.contains(document.activeElement)) {
					(document.activeElement as HTMLElement).blur();
				}
				if (Dialog.open === dialog) button?.click();
			}
		} else if (!open_interface) {
			const is_edit_action = edit_action_colors.has(action);
			if (action === 'option') {
				setMidiAlt(true);
			} else if (action === 'precision') {
				Pressing.midi_precision = true;
			} else if (is_edit_action || tools.includes(action)) {
				BarItems[action].trigger();
				if (is_edit_action) flashes.set(note, performance.now() + 150);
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
			releasePads();
			flashes.clear();
			if (input) input.onmidimessage = onMessage;
			console.info('[MIDI Fighter]', input ? 'Connected to ' + input.name : 'Disconnected');
		}
		if (output !== next_output) {
			turnOffLights();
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
	window.addEventListener('blur', onFocusLost);
	window.addEventListener('pagehide', onFocusLost);
	midi.addEventListener('statechange', refreshPorts);
	refreshPorts();
}
