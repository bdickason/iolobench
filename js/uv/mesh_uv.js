import {prepareArtwork, wantsArtwork} from "./mesh_artwork";

// Work in bitmap space so a model unit has the same scale along both axes.
export function uvPixelSize(texture) {
	return texture && texture.width && texture.display_height
		? [texture.getUVWidth() / texture.width, texture.getUVHeight() / texture.display_height]
		: [1, 1];
}

export function singleUVQuad() {
	if (!Modes.edit || Outliner.selected.length != 1) return;
	let mesh = Mesh.selected[0];
	if (!mesh || mesh.locked || mesh.getSelectedFaces().length != 1) return;
	let face = mesh.faces[mesh.getSelectedFaces()[0]];
	if (face?.vertices.length != 4 || face.getUVIsland(1).length != 1) return;
	let vertices = face.getSortedVertices().map(key => new THREE.Vector3().fromArray(mesh.vertices[key]));
	let normal = new THREE.Vector3().fromArray(face.getNormal(true));
	let plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, vertices[0]);
	if (Math.abs(plane.distanceToPoint(vertices[3])) > 1e-6 * vertices[0].distanceTo(vertices[2])) return;
	return face;
}

export function fitUVToGeometry() {
	let face = singleUVQuad();
	if (!face) return;
	let mesh = face.mesh;
	let keys = face.getSortedVertices();
	let points = keys.map(key => new THREE.Vector3().fromArray(mesh.vertices[key]));
	let longest = 0;
	let length = 0;
	for (let i = 0; i < 4; i++) {
		let distance = points[i].distanceTo(points[(i + 1) % 4]);
		if (distance > length) {
			longest = i;
			length = distance;
		}
	}
	let normal = new THREE.Vector3().fromArray(face.getNormal(true));
	let texture = face.getTexture();
	let pixel = uvPixelSize(texture);
	let uv = keys.map(key => new THREE.Vector2(face.uv[key][0] / pixel[0], face.uv[key][1] / pixel[1]));
	let next = (longest + 1) % 4;
	let edge = uv[next].clone().sub(uv[longest]);
	if (!edge.lengthSq()) return Blockbench.showQuickMessage('uv_editor.fit_zero_edge');
	let area = 0;
	for (let i = 0; i < 4; i++) {
		let j = (i + 1) % 4;
		let first = points[j].clone().sub(points[i]);
		let second = points[(i + 2) % 4].clone().sub(points[j]);
		if (first.cross(second).dot(normal) <= 1e-10 * length * length) {
			return Blockbench.showQuickMessage('uv_editor.fit_degenerate');
		}
		area += uv[i].cross(uv[j]);
	}
	if (!area) return Blockbench.showQuickMessage('uv_editor.fit_degenerate');

	// The reference edge is the local X axis in both planes. UV winding picks
	// which side of that edge the other corners occupy, including mirrored UVs.
	let x = points[next].clone().sub(points[longest]).normalize();
	let y = normal.cross(x).multiplyScalar(Math.sign(area));
	let across = new THREE.Vector2(-edge.y, edge.x);
	let size = [Project.getUVWidth(texture), Project.getUVHeight(texture)];
	let changed = false;
	let result = points.map((point, i) => {
		let original = face.uv[keys[i]];
		if (i == longest || i == next) return original;
		let offset = point.clone().sub(points[longest]);
		let mapped = uv[longest].clone()
			.addScaledVector(edge, offset.dot(x) / length)
			.addScaledVector(across, offset.dot(y) / length);
		return mapped.toArray().map((value, axis) => {
			value *= pixel[axis];
			if (Math.abs(original[axis] - value) < 1e-10) return original[axis];
			changed = true;
			return value;
		});
	});
	if (result.some(pair => pair.some((value, axis) => !Number.isFinite(value) || value < 0 || value > size[axis]))) {
		return Blockbench.showQuickMessage('uv_editor.fit_outside');
	}
	if (!changed) return;
	Undo.initEdit({elements: [mesh], uv_only: true, mirror_modeling: false});
	keys.forEach((key, i) => face.uv[key].replace(result[i]));
	mesh.preview_controller.updateUV(mesh);
	UVEditor.loadData();
	Undo.finishEdit('Fit UV to Geometry');
	UVEditor.message('uv_editor.uv_only');
}

export function hasMeshUVSelection() {
	if (!Modes.edit || !Mesh.selected.length) return false;
	return UVEditor.getMappableElements().every(el => el instanceof Mesh) &&
		Mesh.selected.some(mesh => !mesh.locked && mesh.getSelectedFaces().some(key => mesh.faces[key]?.vertices.length >= 3));
}

export function meshUVSelection() {
	let elements = UVEditor.getMappableElements();
	if (!elements.length || !elements.every(el => el instanceof Mesh)) return;
	let faces = elements.filter(mesh => !mesh.locked).flatMap(mesh => mesh.getSelectedFaces().map(key => mesh.faces[key]))
		.filter(face => face && face.vertices.length >= 3);
	if (!faces.length) return;
	let points = faces.flatMap(face => face.vertices.map(key => face.uv[key]));
	let bounds = [Infinity, Infinity, -Infinity, -Infinity];
	for (let [u, v] of points) {
		bounds[0] = Math.min(bounds[0], u);
		bounds[1] = Math.min(bounds[1], v);
		bounds[2] = Math.max(bounds[2], u);
		bounds[3] = Math.max(bounds[3], v);
	}
	return {elements: [...new Set(faces.map(face => face.mesh))], faces, points, bounds};
}

function refreshUV(elements) {
	if (!Project) return;
	UVEditor.loadData();
	Canvas.updateView({elements, element_aspects: {uv: true}});
}

// Preview absolute transforms of the starting corners. Restore the start before
// opening undo so Escape or a round trip creates no history.
function meshUVEdit(selection, label) {
	let {points, elements} = selection;
	let original = points.map(uv => uv.slice());
	let preview;
	function restore() {
		if (!preview) return;
		points.forEach((uv, i) => uv.replace(original[i]));
		preview.artwork?.restore();
	}
	function apply(result) {
		points.forEach((uv, i) => uv.replace(result.transform(...original[i])));
	}
	function show(update) {
		restore();
		preview = update();
		if (preview.transform) {
			apply(preview);
			if (points.every((uv, i) => uv.equals(original[i]))) {
				delete preview.transform;
			} else {
				preview.artwork?.draw();
			}
		}
		refreshUV(elements);
		return preview;
	}
	function finish(released) {
		if (!preview) return;
		restore();
		if (released && preview.error) Blockbench.showQuickMessage(preview.error, 2400);
		if (released && preview.transform) {
			let aspects = {elements, uv_only: true, mirror_modeling: false};
			let artwork = preview.artwork;
			if (artwork) Object.assign(aspects, {textures: [artwork.texture], bitmap: true, mesh_artwork: artwork.texture.uuid});
			Undo.initEdit(aspects);
			apply(preview);
			if (artwork) artwork.texture.edit(artwork.draw, {no_undo: true});
			UVEditor.vue.artwork_overlaps = new Set();
			Undo.finishEdit(label);
		}
		refreshUV(elements);
	}
	return {show, finish};
}

function dragMeshUV(event, selection, {label, hint, update, onClick}) {
	if (event.which == 2 || event.which == 3) return;
	convertTouchEvent(event);
	let edit = meshUVEdit(selection, label);
	let panel = UVEditor.vue;
	function relativePosition(e) {
		let rect = panel.$refs.frame.getBoundingClientRect();
		return [e.clientX - rect.left, e.clientY - rect.top];
	}
	let previous = relativePosition(event);
	let units = [UVEditor.getUVWidth() / panel.inner_width, UVEditor.getUVHeight() / panel.inner_height];
	let fine = Pressing.isMultiSelect(event);
	let precision = canvasGridSize(false, true) / canvasGridSize(false, false);
	let base = [0, 0], delta = [0, 0];
	let preview, moved = false;
	function move(e) {
		convertTouchEvent(e);
		let position = relativePosition(e);
		if (position.equals(previous)) return;
		// Change sensitivity only for new travel. A UV-only move may already
		// have a fractional offset when resuming whole-pixel steps.
		if (fine != Pressing.isMultiSelect(e)) {
			fine = !fine;
			base = preview?.delta || delta;
			delta = base;
		}
		delta = delta.map((value, i) => value + (position[i] - previous[i]) * units[i] * (fine ? precision : 1));
		previous = position;
		moved = panel.dragging_uv = true;
		preview = edit.show(() => update(delta, e, fine, base, precision));
		Blockbench.setCursorTooltip(preview.hint || (preview.error ? tl(preview.error) : hint));
	}
	function keydown(e) {
		if (['Meta', 'Control', 'Alt', 'Shift'].includes(e.key)) return;
		// Keep save, undo and selection shortcuts out of a live preview.
		e.preventDefault();
		e.stopImmediatePropagation();
		if (e.key == 'Escape') stop(e);
	}
	function stop(e) {
		mode_change.delete();
		removeEventListeners(document, 'mousemove touchmove', move);
		removeEventListeners(document, 'mouseup touchend touchcancel', stop);
		document.removeEventListener('keydown', keydown, true);
		window.removeEventListener('blur', stop);
		Blockbench.setCursorTooltip();
		let released = e.type == 'mouseup' || e.type == 'touchend';
		if (!moved) return released && onClick?.();
		if (e.key == 'Escape') {
			// The pointer is still down. Suppress its eventual background click.
			let clear = () => {
				removeEventListeners(document, 'mouseup touchend mousedown touchstart', clear, true);
				setTimeout(() => panel.dragging_uv = false, 10);
			};
			addEventListeners(document, 'mouseup touchend mousedown touchstart', clear, true);
		} else {
			setTimeout(() => panel.dragging_uv = false, 10);
		}
		edit.finish(released);
	}
	let mode_change = Blockbench.on('unselect_mode', stop);
	Blockbench.setCursorTooltip(hint);
	addEventListeners(document, 'mousemove touchmove', move);
	addEventListeners(document, 'mouseup touchend touchcancel', stop);
	document.addEventListener('keydown', keydown, true);
	window.addEventListener('blur', stop);
}

export function dragMeshFaces(event, selection, onClick) {
	let {faces} = selection;
	let texture = UVEditor.texture;
	let pixel = uvPixelSize(texture);
	let with_art = wantsArtwork(event, faces);
	let artwork;
	dragMeshUV(event, selection, {
		label: 'Move UV', onClick,
		hint: tl(with_art ? 'uv_editor.move_artwork' : 'uv_editor.uv_only'),
		update(delta, e, fine, base, precision) {
			let distance = delta.map((value, i) => {
				let origin = with_art ? 0 : base[i];
				let step = pixel[i] * (fine && !with_art ? precision : 1);
				let count = Math.round((value - origin) / step);
				return origin + count * step;
			});
			let [u, v] = distance;
			if (!u && !v) return {delta: distance};
			if (with_art) {
				artwork ??= prepareArtwork(texture, faces);
				if (artwork.error) return artwork;
				let dx = Math.round(u / pixel[0]), dy = Math.round(v / pixel[1]);
				artwork.transform((x, y) => [x + dx, y + dy]);
			}
			return {artwork, delta: distance, transform: (a, b) => [a + u, b + v]};
		}
	});
}

export function resizeMeshUV(event, x, y) {
	let selection = meshUVSelection();
	if (!selection) return;
	let {bounds} = selection;
	let sides = [x, y];
	let extent = [bounds[2] - bounds[0], bounds[3] - bounds[1]];
	if (!extent[0] || !extent[1]) return;
	let anchor = sides.map((side, i) => bounds[i + (side < 0 ? 2 : 0)]);
	let span = sides.map((side, i) => side * extent[i]);
	let pixel = uvPixelSize(UVEditor.texture);
	dragMeshUV(event, selection, {
		label: 'Resize UV', hint: tl('uv_editor.uv_only'),
		update(delta, e, fine) {
			function scale(i, ratio) {
				if (!span[i] || Math.abs(ratio - 1) < 1e-10) return 1;
				if (!fine) {
					let edge = anchor[i] + span[i] * ratio;
					let snapped = Math.round(edge / pixel[i]) * pixel[i];
					ratio = (snapped - anchor[i]) / span[i];
				}
				// Stop on the first pixel edge beyond the anchor before a flip.
				let first = (Math.floor(sides[i] * anchor[i] / pixel[i]) + 1) * pixel[i] - sides[i] * anchor[i];
				let minimum = fine ? 0.0001 : Math.min(1, first / extent[i]);
				return Math.max(ratio, minimum);
			}
			let sx, sy;
			if (x && y && (e.shiftKey || Pressing.overrides.shift)) {
				// Project onto the original diagonal. Snap only the longer pixel
				// dimension, then use the same ratio on both axes.
				let ratio = 1 + (delta[0] * span[0] + delta[1] * span[1]) / (span[0] ** 2 + span[1] ** 2);
				let axis = extent[0] / pixel[0] >= extent[1] / pixel[1] ? 0 : 1;
				sx = sy = scale(axis, ratio);
			} else {
				sx = x ? scale(0, 1 + delta[0] / span[0]) : 1;
				sy = y ? scale(1, 1 + delta[1] / span[1]) : 1;
			}
			if (sx == 1 && sy == 1) return {};
			return {transform: (u, v) => [
				sx == 1 ? u : anchor[0] + (u - anchor[0]) * sx,
				sy == 1 ? v : anchor[1] + (v - anchor[1]) * sy,
			]};
		}
	});
}

function rotationCenter([left, top, right, bottom]) {
	return [(left + right) / 2, (top + bottom) / 2];
}

function meshTurn(selection, angle, with_art) {
	if (!Number.isFinite(angle) || Math.abs(Math.trimDeg(angle % 360)) < 1e-10) return {};
	let [cx, cy] = rotationCenter(selection.bounds);
	let sin = Math.sin(Math.degToRad(angle % 360));
	let cos = Math.cos(Math.degToRad(angle % 360));
	if (angle % 90 == 0) {
		sin = Math.round(sin);
		cos = Math.round(cos);
	}
	function transform(u, v) {
		return [
			cx + (u - cx) * cos - (v - cy) * sin,
			cy + (u - cx) * sin + (v - cy) * cos,
		];
	}
	// Snap only bitmap origins. When width and height differ in parity,
	// the destination top left is half a pixel off-grid. Using that same
	// rounded origin on the next turn avoids accumulating a pixel of drift.
	if (with_art && angle % 90 == 0) {
		let texture = UVEditor.texture;
		let artwork = selection.artwork ??= prepareArtwork(texture, selection.faces);
		if (!artwork.error) {
			let [du, dv] = uvPixelSize(texture);
			let [left, top, right, bottom] = selection.bounds;
			let w = Math.round((right - left) / du), h = Math.round((bottom - top) / dv);
			let x0 = Math.round(left / du), y0 = Math.round(top / dv);
			let x1 = Math.round(cx / du - h / 2), y1 = Math.round(cy / dv - w / 2);
			artwork.transform((x, y) => {
				if (sin == 1) return [x1 + h - 1 - (y - y0), y1 + (x - x0)];
				if (sin == -1) return [x1 + (y - y0), y1 + w - 1 - (x - x0)];
				return [x0 + w - 1 - (x - x0), y0 + h - 1 - (y - y0)];
			});
			return {transform, artwork};
		}
	}
	return {transform};
}

export function turnMeshUV(angle, event) {
	let selection = meshUVSelection();
	if (!selection) return;
	let edit = meshUVEdit(selection, 'Rotate UV');
	let result = edit.show(() => meshTurn(selection, angle, wantsArtwork(event, selection.faces)));
	edit.finish(true);
	UVEditor.message(result.artwork ? 'uv_editor.move_artwork' : 'uv_editor.uv_only');
}

export function startMeshTurn(event) {
	let input = event.target;
	if (!this.angle_edit) {
		let selection = meshUVSelection();
		if (!selection) return;
		let edit = meshUVEdit(selection, 'Rotate UV');
		let leave = e => {
			if (e.target != input) this.finishMeshTurn(event, true);
		};
		document.addEventListener('mousedown', leave, true);
		let mode_change = Blockbench.on('unselect_mode', () => this.finishMeshTurn(event, false));
		this.angle_edit = {edit, selection, leave, mode_change};
	}
	let {edit, selection} = this.angle_edit;
	let result = edit.show(() => meshTurn(selection, input.valueAsNumber, wantsArtwork(event, selection.faces)));
	Blockbench.setStatusBarText(tl(result.artwork ? 'uv_editor.move_artwork' : 'uv_editor.uv_only'));
}

export function finishMeshTurn(event, commit) {
	let input = event.target;
	if (this.angle_edit) {
		let {edit, leave, mode_change} = this.angle_edit;
		delete this.angle_edit;
		document.removeEventListener('mousedown', leave, true);
		mode_change.delete();
		edit.finish(commit && Number.isFinite(input.valueAsNumber));
		Blockbench.setStatusBarText();
	}
	input.value = '';
	input.blur();
}

export function dragMeshTurn(event) {
	let selection = meshUVSelection();
	if (!selection) return;
	convertTouchEvent(event);
	let [cx, cy] = rotationCenter(selection.bounds);
	let frame = UVEditor.vue.$refs.frame;
	function direction(e) {
		let rect = frame.getBoundingClientRect();
		return Math.radToDeg(Math.atan2(
			e.clientY - rect.top - frame.clientTop - cy * UVEditor.inner_height / UVEditor.getUVHeight(),
			e.clientX - rect.left - frame.clientLeft - cx * UVEditor.inner_width / UVEditor.getUVWidth()
		));
	}
	let with_art = wantsArtwork(event, selection.faces);
	let last = direction(event), total = 0;
	dragMeshUV(event, selection, {
		label: 'Rotate UV', hint: tl('uv_editor.uv_only'),
		update(delta, e, fine, base, precision) {
			let current = direction(e);
			total += Math.trimDeg(current - last) * (fine ? precision : 1);
			last = current;
			let angle = e.shiftKey || Pressing.overrides.shift ? Math.round(total / 15) * 15 : total;
			let result = meshTurn(selection, angle, with_art);
			result.hint = Math.round(angle * 100) / 100 + '° · ' + tl(result.artwork ? 'uv_editor.move_artwork' : 'uv_editor.uv_only');
			return result;
		}
	});
}
