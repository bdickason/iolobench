import {canJoinFaces} from "./mesh_islands";
import {uvPixelSize} from "./mesh_coordinates";

function* layoutFaces() {
	if (!Modes.edit) return;
	let whole = BarItems.selection_mode?.value == 'object' && !Mesh.selected.some(mesh => mesh.getSelectedFaces().length);
	for (let mesh of Mesh.selected) {
		if (mesh.locked) continue;
		let keys = whole ? Object.keys(mesh.faces) : mesh.getSelectedFaces();
		for (let key of keys) {
			let face = mesh.faces[key];
			if (face?.vertices.length >= 3 && face.getNormal().some(Boolean)) yield [face, key];
		}
	}
}

export function canGenerateUVLayout() {
	return !layoutFaces().next().done;
}

function position(face, key) {
	return new THREE.Vector3().fromArray(face.mesh.vertices[key]);
}

// Unfold around an existing edge, or put the seed's longest edge on U.
// V runs down the image, so the outward normal maps to clockwise UVs.
function project(face, [a, b], parent) {
	let origin = position(face, a);
	let along = position(face, b).sub(origin).normalize();
	let across = along.clone().cross(new THREE.Vector3().fromArray(face.getNormal(true))).normalize();
	let start = parent ? parent[a] : new THREE.Vector2();
	let x = parent ? parent[b].clone().sub(start).normalize() : new THREE.Vector2(1, 0);
	let y = new THREE.Vector2(-x.y, x.x);
	let uv = {};
	for (let key of face.vertices) {
		let delta = position(face, key).sub(origin);
		uv[key] = start.clone().addScaledVector(x, delta.dot(along)).addScaledVector(y, delta.dot(across));
	}
	if (parent) {
		uv[a] = parent[a].clone();
		uv[b] = parent[b].clone();
	}
	return uv;
}

// Each projected boundary is clockwise. A supporting edge separating the
// polygons allows contact along a hinge but rejects interior overlap.
function separated(a, b) {
	return a.some((point, i) => {
		let edge = a[(i+1) % a.length].clone().sub(point);
		return b.every(other => edge.cross(other.clone().sub(point)) >= -1e-9);
	});
}

function unfold(seed, remaining, adjacency) {
	let edges = seed.getEdges();
	let length = ([a,b]) => position(seed, a).distanceToSquared(position(seed, b));
	let longest = edges.sort((a,b) => length(b) - length(a))[0];
	let parts = [];

	function add(face, uv) {
		let polygon = face.getSortedVertices().map(key => uv[key]);
		let box = new THREE.Box2().setFromPoints(polygon);
		if (parts.some(part => part.box.intersectsBox(box) &&
			!separated(part.polygon, polygon) && !separated(polygon, part.polygon))) return;
		remaining.delete(face);
		parts.push({face, uv, polygon, box});
	}
	add(seed, project(seed, longest));
	for (let part of parts) {
		for (let i = 0; i < part.face.vertices.length; i++) {
			let match = part.face.getAdjacentFace(i, adjacency);
			if (!match || !remaining.has(match.face)) continue;
			let seam = seed.mesh.getSeam(match.edge);
			if (!canJoinFaces(seed, part.face, match.face, seam)) continue;
			// A second path around a loop must not weld across a cut.
			if (match.face.getEdges().some(edge => seed.mesh.getSeam(edge) == 'divide' &&
				parts.some(other => edge.every(key => other.uv[key])))) continue;
			add(match.face, project(match.face, match.edge, part.uv));
		}
	}

	// Square off slight shear on isolated parallelograms, keeping both
	// edge lengths. More oblique sides retain their projected slope.
	if (parts.length == 1 && edges.length == 4) {
		let uv = parts[0].uv;
		let [a,b] = longest;
		let c = edges.find(edge => edge[0] == b)[1];
		let d = edges.find(edge => edge[1] == a)[0];
		let side = uv[d].length();
		if (Math.abs(uv[d].x) < side * Math.sin(Math.PI / 18) &&
			uv[c].clone().sub(uv[b]).distanceTo(uv[d]) < side * 1e-6) {
			uv[d].set(0, -side);
			uv[c].set(uv[b].x, -side);
		}
	}
	let points = parts.flatMap(part => part.polygon);
	let bounds = new THREE.Box2().setFromPoints(points);
	if (parts.length > 1) {
		// A triangle's longest edge can be an internal diagonal. Align the
		// island with the longest boundary instead when that saves space.
		let boundary = new Map();
		for (let {face, uv} of parts) {
			for (let [a,b] of face.getEdges()) {
				let key = [a,b].sort().join('_');
				if (boundary.has(key)) boundary.delete(key);
				else boundary.set(key, uv[b].clone().sub(uv[a]));
			}
		}
		let direction = new THREE.Vector2();
		for (let edge of boundary.values()) if (edge.lengthSq() > direction.lengthSq()) direction = edge;
		let origin = new THREE.Vector2();
		let rotated = points.map(point => point.clone().rotateAround(origin, -direction.angle()));
		let candidate = new THREE.Box2().setFromPoints(rotated);
		let area = box => (box.max.x-box.min.x) * (box.max.y-box.min.y);
		if (area(candidate) < area(bounds)) {
			points.forEach((point,i) => point.copy(rotated[i]));
			bounds = candidate;
		}
	}
	let {x: w, y: h} = bounds.getSize(new THREE.Vector2());
	for (let point of points) point.sub(bounds.min);
	return {parts, w, h};
}

// Maintain empty rectangles. The four strips can overlap, so every
// placement must be subtracted from all of them.
function subtract(free, x, y, right, bottom) {
	let intact = [], strips = [];
	for (let r of free) {
		if (right <= r.x || bottom <= r.y || x >= r.right || y >= r.bottom) {
			intact.push(r);
			continue;
		}
		if (x > r.x) strips.push({...r, right: x});
		if (y > r.y) strips.push({...r, bottom: y});
		if (right < r.right) strips.push({...r, x: right});
		if (bottom < r.bottom) strips.push({...r, y: bottom});
	}
	function contains(a, b) {
		return a.x <= b.x && a.y <= b.y && a.right >= b.right && a.bottom >= b.bottom;
	}
	let keep = [];
	for (let strip of strips) {
		if (intact.some(r => contains(r, strip)) || keep.some(r => contains(r, strip))) continue;
		keep = keep.filter(r => !contains(strip, r));
		keep.push(strip);
	}
	return intact.concat(keep);
}

// Reserve conservative horizontal slices so a diagonal face doesn't
// claim the entire sheet. Bound the work independently of bitmap size.
function reserve(sheet, face) {
	let {ax, ay, bx, by} = face.getBoundingRect();
	if (ax >= bx || ay >= by) return;
	let {pixel: [u,v], gap} = sheet;
	let edges = face instanceof MeshFace ? face.getEdges().map(edge => edge.map(k => face.uv[k])) : [];
	if (!edges.some(([a,b]) => a[0] != b[0] && a[1] != b[1])) {
		sheet.free = subtract(sheet.free, ax/u-gap, ay/v-gap, bx/u+gap, by/v+gap);
		return;
	}
	let count = Math.min(16, Math.ceil((by-ay)/v));
	for (let i = 0; i < count; i++) {
		let top = ay + (by-ay)*i/count;
		let bottom = ay + (by-ay)*(i+1)/count;
		let xs = [];
		for (let [[x,y],[endX,endY]] of edges) {
			if (y >= top && y <= bottom) xs.push(x);
			if (y == endY) continue;
			for (let line of [top,bottom]) {
				let t = (line-y)/(endY-y);
				if (t >= 0 && t <= 1) xs.push(x + t*(endX-x));
			}
		}
		sheet.free = subtract(sheet.free, Math.min(...xs)/u-gap, top/v-gap, Math.max(...xs)/u+gap, bottom/v+gap);
	}
}

function pack(sheets, scale) {
	let placements = [];
	for (let {islands, free, gap, pixel} of sheets) {
		for (let island of islands) {
			let best;
			for (let r of free) {
				for (let turn of [false, true]) {
					let w = (turn ? island.h : island.w) * scale + gap;
					let h = (turn ? island.w : island.h) * scale + gap;
					if (r.x + w > r.right || r.y + h > r.bottom) continue;
					if (!best || r.y < best.y || (r.y == best.y && r.x < best.x)) {
						best = {x: r.x, y: r.y, w, h, turn};
					}
				}
			}
			if (!best) return;
			let {x,y,w,h,turn} = best;
			free = subtract(free, x, y, x+w, y+h);
			placements.push({island, x, y, turn, pixel, scale});
		}
	}
	return placements;
}

export function generateUVLayout() {
	let selected = new Map(layoutFaces());
	if (!selected.size) return;
	let sheets = new Map();
	let adjacency = new Map();
	for (let [face, key] of selected) {
		let texture = face.getTexture() || null;
		if (!sheets.has(texture)) {
			let pixel = uvPixelSize(texture);
			let width = Project.getUVWidth(texture) / pixel[0];
			let height = Project.getUVHeight(texture) / pixel[1];
			let short = Math.min(width, height);
			let gap = Math.min(short / 16, Math.ceil(short / 128));
			sheets.set(texture, {pixel, gap, free: [{x: gap, y: gap, right: width, bottom: height}], faces: new Set(), islands: []});
		}
		sheets.get(texture).faces.add(face);
		if (!adjacency.has(face.mesh)) adjacency.set(face.mesh, {});
		let map = adjacency.get(face.mesh);
		for (let vertex of face.vertices) (map[vertex] ??= []).push(key);
	}
	for (let element of Outliner.elements) {
		if (!(element instanceof Mesh || element instanceof Cube)) continue;
		for (let face of Object.values(element.faces)) {
			if (selected.has(face) || face.texture === null) continue;
			let sheet = sheets.get(face.getTexture() || null);
			if (sheet) reserve(sheet, face);
		}
	}

	let low = 0, high = Infinity, result;
	for (let sheet of sheets.values()) {
		let available = sheet.free.reduce((max,r) => Math.max(max, r.right-r.x, r.bottom-r.y), 0);
		for (let face of sheet.faces) {
			let island = unfold(face, sheet.faces, adjacency.get(face.mesh));
			if (!(island.w > 0 && island.h > 0)) return;
			sheet.islands.push(island);
			let longest = Math.max(island.w, island.h);
			high = Math.min(high, available / longest);
		}
		sheet.islands.sort((a,b) => Math.max(b.w,b.h) - Math.max(a.w,a.h) || b.w*b.h - a.w*a.h);
	}
	// Fit every sheet at the same pixels per model unit before opening undo.
	for (let i = 0; i < 18; i++) {
		let scale = (low + high) / 2;
		let attempt = pack(sheets.values(), scale);
		if (attempt) {
			result = attempt;
			low = scale;
		} else high = scale;
	}
	if (!result) return Blockbench.showQuickMessage('uv_editor.layout_full');
	let changes = [];
	for (let {island, x, y, turn, pixel, scale} of result) {
		for (let {face, uv} of island.parts) {
			for (let key of face.vertices) {
				let point = uv[key];
				let u = turn ? island.h - point.y : point.x;
				let v = turn ? point.x : point.y;
				let pair = [(x + u*scale)*pixel[0], (y + v*scale)*pixel[1]];
				if (!face.uv[key].equals(pair)) changes.push([face.uv[key], pair]);
			}
		}
	}
	if (!changes.length) return;
	let elements = [...adjacency.keys()];
	Undo.initEdit({elements, uv_only: true, mirror_modeling: false});
	for (let [original, pair] of changes) original.replace(pair);
	for (let mesh of elements) {
		// The panel filters large meshes and the selected-faces display mode.
		if (!mesh.getSelectedFaces().length && (UVEditor.vue.display_uv == 'selected_faces' || Object.keys(mesh.faces).length > 2000)) {
			mesh.getSelectedFaces(true).replace(Object.keys(mesh.faces).filter(key => selected.has(mesh.faces[key])));
		}
		mesh.preview_controller.updateUV(mesh);
	}
	UVEditor.loadData();
	Undo.finishEdit('Generate UV Layout');
}
