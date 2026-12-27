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
// opening undo so a rejected drop, Escape or a round trip creates no history.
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
			if (artwork) Object.assign(aspects, {textures: [artwork.texture], bitmap: true});
			Undo.initEdit(aspects);
			apply(preview);
			if (artwork) artwork.texture.edit(artwork.draw, {no_undo: true});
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
	let viewport = panel.$refs.viewport;
	let previous = [event.clientX + viewport.scrollLeft, event.clientY + viewport.scrollTop];
	let units = [UVEditor.getUVWidth() / panel.inner_width, UVEditor.getUVHeight() / panel.inner_height];
	let fine = Pressing.isMultiSelect(event);
	let precision = canvasGridSize(false, true) / canvasGridSize(false, false);
	let base = [0, 0], delta = [0, 0];
	let preview, moved = false;
	function move(e) {
		convertTouchEvent(e);
		let position = [e.clientX + viewport.scrollLeft, e.clientY + viewport.scrollTop];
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

// Count covered texels even where the image is transparent. Hidden geometry
// still samples the sheet. Only the selected mask can overlap its own move.
function prepareArtwork(texture, faces) {
	let {width, height, ctx} = texture;
	let empty = {error: 'uv_editor.artwork_empty'};
	// The saved project ID can outlive the image editor tab it pointed at.
	if (texture.getSyncTarget()) return {error: 'uv_editor.artwork_synced'};
	if (texture.layers_enabled) return {error: 'uv_editor.artwork_layered'};
	if (texture.frameCount > 1) return {error: 'uv_editor.artwork_animated'};
	if (texture.error || !width || !height || texture.canvas.width != width || texture.canvas.height != height) {
		return {error: 'uv_editor.artwork_unavailable'};
	}
	let selected = new Set(faces);
	let source = new Set(), protected_pixels = new Set();
	let [du, dv] = uvPixelSize(texture);
	let repeat = texture.wrap_mode == 'repeat';
	function protect(x, y) {
		x = repeat ? ((x % width) + width) % width : Math.clamp(x, 0, width - 1);
		y = repeat ? ((y % height) + height) % height : Math.clamp(y, 0, height - 1);
		protected_pixels.add(x + y * width);
	}
	for (let element of Outliner.elements) {
		if (!element.faces) continue;
		for (let face of Object.values(element.faces)) {
			if (face.getTexture() !== texture || face.vertices?.length < 3) continue;
			let {ax, ay, bx, by} = face.getBoundingRect();
			if (selected.has(face) && (ax < 0 || ay < 0 || bx > texture.getUVWidth() || by > texture.getUVHeight())) {
				return {error: 'uv_editor.artwork_clipped'};
			}
			// Bound work for arbitrarily tiled faces.
			if ((bx - ax) / du > 4 * width || (by - ay) / dv > 4 * height) return {error: 'uv_editor.artwork_tiled'};
			let matrix = face instanceof MeshFace && face.getOccupationMatrix(true, [0, 0], {}, true);
			if (matrix && Object.keys(matrix).length) {
				for (let x in matrix) {
					for (let y in matrix[x]) {
						if (selected.has(face)) source.add(+x + y * width);
						else protect(+x, +y);
					}
				}
			} else {
				if (selected.has(face)) return empty;
				// Cube rectangles and collapsed UVs still sample at least one pixel.
				let left = Math.floor(ax / du), top = Math.floor(ay / dv);
				for (let y = top; y < Math.max(top + 1, Math.ceil(by / dv)); y++) {
					for (let x = left; x < Math.max(left + 1, Math.ceil(bx / du)); x++) protect(x, y);
				}
			}
		}
	}
	if (!source.size) return empty;
	for (let index of source) {
		if (protected_pixels.has(index)) return {error: 'uv_editor.artwork_shared'};
	}
	let snapshot = ctx.getImageData(0, 0, width, height);
	let original = new Uint32Array(snapshot.data.buffer);
	let buffer = ctx.createImageData(width, height);
	let pixels = new Uint32Array(buffer.data.buffer);
	function display(data) {
		ctx.putImageData(data, 0, 0);
		texture.getOwnMaterial().map.needsUpdate = true;
	}
	return {
		texture,
		restore: () => display(snapshot),
		draw: () => display(buffer),
		move(dx, dy) {
			let offset = dx + dy * width;
			for (let index of source) {
				let target = index + offset;
				if (protected_pixels.has(target)) return 'uv_editor.artwork_destination';
				if (!source.has(target) && snapshot.data[target * 4 + 3]) return 'uv_editor.artwork_occupied';
			}
			pixels.set(original);
			for (let index of source) pixels[index] = 0;
			for (let index of source) pixels[index + offset] = original[index];
		}
	};
}

export function dragMeshFaces(event, selection, onClick) {
	let {faces, bounds} = selection;
	let texture = UVEditor.texture;
	let pixel = uvPixelSize(texture);
	let with_art = BarItems.move_texture_with_uv.value && !event.altKey && !Pressing.overrides.alt &&
		faces.some(face => face.getTexture() || face.texture);
	let size = [UVEditor.getUVWidth(), UVEditor.getUVHeight()];
	let artwork;
	dragMeshUV(event, selection, {
		label: 'Move UV', onClick,
		hint: tl(with_art ? 'uv_editor.move_artwork' : 'uv_editor.uv_only'),
		update(delta, e, fine, base, precision) {
			let distance = delta.map((value, i) => {
				let origin = with_art ? 0 : base[i];
				let step = pixel[i] * (fine && !with_art ? precision : 1);
				let count = Math.round((value - origin) / step);
				if (!with_art && UVEditor.isUVClamped()) {
					let min = Math.ceil((-bounds[i] - origin) / step);
					let max = Math.floor((size[i] - bounds[i+2] - origin) / step);
					count = Math.clamp(count, min, max);
				}
				return origin + count * step;
			});
			let [u, v] = distance;
			if (!u && !v) return {delta: distance};
			if (with_art) {
				if (!texture || faces.some(face => face.getTexture() !== texture)) return {error: 'uv_editor.artwork_unsupported'};
				artwork ??= prepareArtwork(texture, faces);
				if (artwork.error) return artwork;
				if (bounds[0] + u < 0 || bounds[1] + v < 0 || bounds[2] + u > size[0] || bounds[3] + v > size[1]) {
					return {error: 'uv_editor.artwork_clipped'};
				}
				let error = artwork.move(Math.round(u / pixel[0]), Math.round(v / pixel[1]));
				if (error) return {error};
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
	let size = [UVEditor.getUVWidth(), UVEditor.getUVHeight()];
	let limit = sides.map((side, i) => {
		if (!UVEditor.isUVClamped() || !side) return Infinity;
		return ((side > 0 ? size[i] : 0) - anchor[i]) / span[i];
	});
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
				return Math.clamp(ratio, minimum, limit[i]);
			}
			let sx, sy;
			if (x && y && (e.shiftKey || Pressing.overrides.shift)) {
				// Project onto the original diagonal. Snap only the longer pixel
				// dimension, then use the same ratio on both axes.
				let ratio = 1 + (delta[0] * span[0] + delta[1] * span[1]) / (span[0] ** 2 + span[1] ** 2);
				let axis = extent[0] / pixel[0] >= extent[1] / pixel[1] ? 0 : 1;
				sx = sy = Math.min(scale(axis, ratio), ...limit);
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

function meshTurn(selection, angle) {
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
	// Clamping individual corners would shear the result.
	if (UVEditor.isUVClamped()) {
		for (let uv of selection.points) {
			let [x, y] = transform(...uv);
			if (x < 0 || y < 0 || x > UVEditor.getUVWidth() || y > UVEditor.getUVHeight()) {
				return {error: 'uv_editor.turn_outside'};
			}
		}
	}
	return {transform};
}

export function turnMeshUV(angle) {
	let selection = meshUVSelection();
	if (!selection) return;
	let edit = meshUVEdit(selection, 'Rotate UV');
	edit.show(() => meshTurn(selection, angle));
	edit.finish(true);
	UVEditor.message('uv_editor.uv_only');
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
	let result = edit.show(() => meshTurn(selection, input.valueAsNumber));
	Blockbench.setStatusBarText(tl(result.error || 'uv_editor.uv_only'));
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
	let last = direction(event), total = 0;
	dragMeshUV(event, selection, {
		label: 'Rotate UV', hint: tl('uv_editor.uv_only'),
		update(delta, e, fine, base, precision) {
			let current = direction(e);
			total += Math.trimDeg(current - last) * (fine ? precision : 1);
			last = current;
			let angle = e.shiftKey || Pressing.overrides.shift ? Math.round(total / 15) * 15 : total;
			let result = meshTurn(selection, angle);
			result.hint = Math.round(angle * 100) / 100 + '° · ' + tl(result.error || 'uv_editor.uv_only');
			return result;
		}
	});
}
