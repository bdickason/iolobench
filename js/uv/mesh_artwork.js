// A sparse continuation of the texture, scoped to the open project. Neither
// project serialization nor serialized undo history should contain these maps.
const projects = new WeakMap();
const history = new WeakMap();
const empty = new Map();
function sheets() {
	if (!projects.has(Project)) projects.set(Project, new Map());
	return projects.get(Project);
}

export function setupArtworkUndo() {
	Blockbench.on('create_undo_save', ({save, aspects}) => {
		let id = aspects.mesh_artwork;
		if (id) history.set(save, {id, pixels: sheets().get(id) || empty});
	});
	Blockbench.on('load_undo_save', ({save}) => {
		let state = history.get(save);
		if (state) sheets().set(state.id, state.pixels);
	});
}

// Keep the preview tiles separate from the texture canvas and its PNG.
// Fixed-size tiles bound allocation even for widely separated islands.
export function displayArtwork(panel) {
	let wrapper = panel.$refs.off_sheet;
	if (!wrapper) return;
	let texture = panel.texture;
	let pixels = texture && Project && sheets().get(texture.uuid);
	panel.has_off_sheet = !!pixels?.size;
	if (wrapper.pixels === pixels) return;
	wrapper.pixels = pixels;
	wrapper.replaceChildren();
	if (!pixels?.size) return;
	let tiles = new Map();
	const size = 64;
	for (let {x, y, color} of pixels.values()) {
		let left = Math.floor(x / size) * size, top = Math.floor(y / size) * size;
		let key = left + ',' + top;
		let tile = tiles.get(key);
		if (!tile) {
			let data = new ImageData(size, size);
			tile = {left, top, data, values: new Uint32Array(data.data.buffer)};
			tiles.set(key, tile);
		}
		tile.values[x - left + (y - top) * size] = color;
	}
	for (let {left, top, data} of tiles.values()) {
		let canvas = document.createElement('canvas');
		canvas.width = canvas.height = size;
		canvas.getContext('2d').putImageData(data, 0, 0);
		Object.assign(canvas.style, {
			left: left / texture.width * 100 + '%', top: top / texture.height * 100 + '%',
			width: size / texture.width * 100 + '%', height: size / texture.height * 100 + '%',
		});
		wrapper.append(canvas);
	}
}

export function wantsArtwork(event, faces) {
	return BarItems.move_texture_with_uv.value && !(event?.altKey ?? Pressing.alt) && !Pressing.overrides.alt &&
		faces.some(face => face.getTexture() || face.texture);
}

// Check both sets of edge normals so touching edges don't light up.
// Use the same diagonal as the rendered mesh for folded UVs.
function triangles(face) {
	let points = face.getSortedVertices().map(key => face.uv[key]);
	return points.length == 4 ? [points.slice(0, 3), [points[0], points[2], points[3]]] : [points];
}
function separated(a, b) {
	return a.some(([u, v], i) => {
		let [x, y] = a[(i + 1) % 3];
		let project = ([s, t]) => (s - u) * (y - v) - (t - v) * (x - u);
		let end = project(a[(i + 2) % 3]);
		let distances = b.map(project);
		return Math.max(...distances) <= Math.min(0, end) || Math.min(...distances) >= Math.max(0, end);
	});
}

export function prepareArtwork(texture, faces) {
	if (!texture || faces.some(face => face.getTexture() !== texture)) return {error: 'uv_editor.artwork_unsupported'};
	let {width, height, ctx} = texture;
	if (texture.getSyncTarget()) return {error: 'uv_editor.artwork_synced'};
	if (texture.layers_enabled) return {error: 'uv_editor.artwork_layered'};
	if (texture.frameCount > 1) return {error: 'uv_editor.artwork_animated'};
	if (texture.error || !width || !height || texture.canvas.width != width || texture.canvas.height != height) {
		return {error: 'uv_editor.artwork_unavailable'};
	}

	let snapshot = ctx.getImageData(0, 0, width, height);
	let original = new Uint32Array(snapshot.data.buffer);
	let outside = sheets().get(texture.uuid) || empty;
	let sx = width / texture.getUVWidth(), sy = height / texture.getUVHeight();
	let selected = new Set(faces), others = [];
	let source = new Map();
	for (let element of Outliner.elements) {
		if (!element.faces) continue;
		for (let face of Object.values(element.faces)) {
			if (face.getTexture() !== texture || face.vertices?.length < 3) continue;
			let {ax, ay, bx, by} = face.getBoundingRect();
			let left = Math.floor(ax * sx), top = Math.floor(ay * sy);
			let right = Math.max(left + 1, Math.ceil(bx * sx)), bottom = Math.max(top + 1, Math.ceil(by * sy));
			let covers = face instanceof MeshFace && ax < bx && ay < by
				? face.getOccupationTest(true, true).covers
				: (x, y) => x >= left && x < right && y >= top && y < bottom;
			if (!selected.has(face)) {
				others.push({face, covers, ax, ay, bx, by});
				continue;
			}
			for (let y = Math.max(0, top); y < Math.min(height, bottom); y++) {
				for (let x = Math.max(0, left); x < Math.min(width, right); x++) {
					let index = x + y * width;
					if (original[index] && covers(x, y)) source.set(index, {x, y, color: original[index]});
				}
			}
			for (let [key, pixel] of outside) {
				if (covers(pixel.x, pixel.y)) source.set(key, pixel);
			}
		}
	}

	// Cut once, retaining pixels still sampled by other faces, including hidden ones.
	let base = original.slice(), remaining = new Map(outside);
	let bounds = faces.map(face => face.getBoundingRect());
	let shared = others.filter(other => bounds.some(box =>
		Math.floor(other.ax * sx) < Math.ceil(box.bx * sx) && Math.floor(other.bx * sx) >= Math.floor(box.ax * sx) &&
		Math.floor(other.ay * sy) < Math.ceil(box.by * sy) && Math.floor(other.by * sy) >= Math.floor(box.ay * sy)
	));
	for (let [key, {x, y}] of source) {
		if (shared.some(other => other.covers(x, y))) continue;
		if (typeof key == 'number') base[key] = 0;
		else remaining.delete(key);
	}
	let buffer = ctx.createImageData(width, height);
	let pixels = new Uint32Array(buffer.data.buffer);
	let next;
	function overlaps() {
		let affected = new Set();
		for (let face of faces) {
			let {ax, ay, bx, by} = face.getBoundingRect();
			let moving = triangles(face);
			for (let other of others) {
				if (other.ax >= bx || other.ay >= by || other.bx <= ax || other.by <= ay) continue;
				if (!(other.face instanceof MeshFace)) continue;
				let fixed = triangles(other.face);
				if (moving.some(a => fixed.some(b => !separated(a, b) && !separated(b, a)))) affected.add(other.face);
			}
		}
		return affected;
	}
	function display(data, extra, overlaps) {
		ctx.putImageData(data, 0, 0);
		texture.getOwnMaterial().map.needsUpdate = true;
		sheets().set(texture.uuid, extra);
		UVEditor.vue.artwork_overlaps = overlaps;
	}
	return {
		texture,
		restore: () => display(snapshot, outside, new Set()),
		draw: () => display(buffer, next, overlaps()),
		transform(map) {
			pixels.set(base);
			next = new Map(remaining);
			for (let pixel of source.values()) {
				let [x, y] = map(pixel.x, pixel.y);
				if (x >= 0 && x < width && y >= 0 && y < height) pixels[x + y * width] = pixel.color;
				else next.set(x + ',' + y, {x, y, color: pixel.color});
			}
		}
	};
}
