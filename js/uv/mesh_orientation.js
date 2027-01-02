// Only join selected, UV-continuous edges. Walking the whole mesh with
// getUVIsland would also include unselected faces and cross texture sheets.
function selectedIslands(mesh, texture) {
	let edges = new Map(), neighbors = new Map();
	for (let key of mesh.getSelectedFaces()) {
		let face = mesh.faces[key];
		if (!face || face.vertices.length < 3 || face.getTexture() != texture) continue;
		if (face.vertices.some(key => !face.uv[key])) continue;
		let vertices = face.getSortedVertices();
		neighbors.set(face, []);
		vertices.forEach((a, i) => {
			let b = vertices[(i + 1) % vertices.length];
			let id = a < b ? a + ':' + b : b + ':' + a;
			let others = edges.get(id) || [];
			for (let other of others) {
				if (![a, b].every(v => face.uv[v].every((n, axis) => Math.epsilon(n, other.uv[v][axis], 0.2)))) continue;
				neighbors.get(face).push(other);
				neighbors.get(other).push(face);
			}
			others.push(face);
			edges.set(id, others);
		});
	}
	let islands = [];
	for (let seed of neighbors.keys()) {
		let island = new Set([seed]);
		for (let face of island) {
			for (let other of neighbors.get(face)) if (neighbors.has(other)) island.add(other);
			neighbors.delete(face);
		}
		islands.push(island);
	}
	return islands;
}

// Intersect the actual preview triangles with an inset scan line. Center
// on the widest continuous span, even for holes and concave outlines.
function section(triangles, axis, level) {
	let spans = [];
	for (let triangle of triangles) {
		let hits = [];
		triangle.points.forEach((a, i, points) => {
			let b = points[(i+1) % 3];
			if ((a[axis] > level) == (b[axis] > level)) return;
			// Interpolate shared edges in the same order to avoid rounding gaps.
			if (a[axis] > b[axis]) [a,b] = [b,a];
			let t = (level - a[axis]) / (b[axis] - a[axis]);
			hits.push(a[1-axis] + t * (b[1-axis] - a[1-axis]));
		});
		if (hits.length == 2 && hits[0] != hits[1]) {
			spans.push({lo: Math.min(...hits), hi: Math.max(...hits), triangle});
		}
	}
	spans.sort((a, b) => a.lo - b.lo);
	let start, end, width = 0, center;
	for (let {lo, hi} of spans) {
		if (start === undefined || lo > end) start = lo;
		end = Math.max(end ?? hi, hi);
		if (end - start > width) {
			width = end - start;
			center = (start + end) / 2;
		}
	}
	let span = spans.find(s => s.lo <= center && center <= s.hi);
	if (!span) return;
	let uv = axis ? [center, level] : [level, center];
	let {face, keys} = span.triangle;
	return {uv, local: face.UVToLocal(uv, keys), mesh: face.mesh};
}

function islandMarkers(island, inset) {
	let triangles = [], bounds = new THREE.Box2();
	for (let face of island) {
		let [a,b,c,d] = face.getSortedVertices();
		for (let keys of d ? [[a,b,c], [a,c,d]] : [[a,b,c]]) {
			let points = keys.map(key => face.uv[key]);
			let [p,q,r] = points;
			if (!(Math.abs((q[0]-p[0])*(r[1]-p[1]) - (q[1]-p[1])*(r[0]-p[0])) > 1e-12)) continue;
			for (let point of points) bounds.expandByPoint(new THREE.Vector2(...point));
			triangles.push({face, keys, points});
		}
	}
	if (!triangles.length) return [];
	let {min, max} = bounds;
	let dx = Math.min(inset, (max.x-min.x) * 0.15);
	let dy = Math.min(inset, (max.y-min.y) * 0.15);
	let top = section(triangles, 1, min.y + dy);
	let bottom = section(triangles, 1, max.y - dy);
	let right = section(triangles, 0, max.x - dx);
	// On a diagonal strip the right extremity may also be the top or
	// bottom. Slide the tick along the strip until the symbols separate.
	let distance = tick => Math.min(...[top, bottom].filter(Boolean).map(marker =>
		Math.hypot(tick.uv[0] - marker.uv[0], tick.uv[1] - marker.uv[1])));
	if (right && distance(right) < inset * 1.5) {
		for (let step of [1, 2, 3]) {
			let offset = Math.min(dx * (1 + step), (max.x - min.x) * 0.45);
			let candidate = section(triangles, 0, max.x - offset);
			if (candidate && distance(candidate) > distance(right)) right = candidate;
			if (distance(right) >= inset * 1.5) break;
		}
	}
	return [top, bottom, right];
}

function glyph(path, fill, stroke) {
	let canvas = document.createElement('canvas');
	canvas.width = canvas.height = 48;
	let ctx = canvas.getContext('2d');
	ctx.scale(3, 3);
	ctx.lineJoin = 'round';
	ctx.lineWidth = 1.5;
	ctx.fillStyle = fill;
	ctx.strokeStyle = stroke;
	let shape = new Path2D(path);
	ctx.fill(shape);
	ctx.stroke(shape);
	let material = new THREE.PointsMaterial({
		map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
		size: 16, sizeAttenuation: false
	});
	let points = new THREE.Points(new THREE.BufferGeometry(), material);
	points.frustumCulled = false;
	return {image: canvas.toDataURL(), points};
}

let scene, glyphs, markers = [];
export function orientationMarkers() {
	markers = [];
	if (!Modes.edit || this.mode != 'uv' || !BarItems.show_uv_orientation.value) return markers;
	let inset = 10 * this.uv_resolution[0] / this.inner_width;
	for (let mesh of Mesh.selected) {
		for (let island of selectedIslands(mesh, this.texture)) {
			if (!scene) {
				scene = new THREE.Scene();
				glyphs = [
					glyph('M8 2 L14 13 H2 Z', '#72539E', '#C6A9F0'),
					glyph('M3 8 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0', '#214590', '#479EFF'),
					glyph('M6 2 H10 V14 H6 Z', '#717D91', '#C7CDD9')
				];
				for (let glyph of glyphs) scene.add(glyph.points);
			}
			islandMarkers(island, inset).forEach((marker, i) => {
				if (marker) markers.push({...marker, glyph: glyphs[i]});
			});
		}
	}
	return markers;
}

// Draw only in the interactive viewport pass. Share its depth buffer but
// keep these points out of scene traversal, picking, captures and exports.
export function renderOrientation(preview) {
	if (!markers.length) return;
	if (!Modes.edit || !BarItems.show_uv_orientation.value || !UVEditor.vue.$refs.frame) {
		markers = [];
		return;
	}
	if (!UVEditor.panel.isVisible() || !UVEditor.vue.$refs.frame.offsetWidth) return;
	let {camera, renderer} = preview;
	let position = new THREE.Vector3();
	let lift = 8 / (preview.height * camera.projectionMatrix.elements[5]);
	for (let {points} of glyphs) {
		let geometry = points.geometry;
		let buffer = geometry.attributes.position;
		if (!buffer || buffer.count < markers.length) {
			geometry.dispose();
			buffer = new THREE.BufferAttribute(new Float32Array(markers.length * 3), 3);
			geometry.setAttribute('position', buffer);
		}
		let count = 0;
		for (let {mesh, local, glyph} of markers) {
			if (glyph.points != points || !mesh.mesh?.visible || !mesh.selected) continue;
			position.copy(local).applyMatrix4(mesh.mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
			// Lift towards the eye by a few screen pixels to avoid clipping
			// half the symbol on sloping surfaces. Preserve projected x/y.
			if (camera.isOrthographicCamera) position.z += lift;
			else position.multiplyScalar(1 - lift);
			position.applyMatrix4(camera.matrixWorld);
			buffer.setXYZ(count++, position.x, position.y, position.z);
		}
		geometry.setDrawRange(0, count);
		buffer.needsUpdate = true;
	}
	let clear = renderer.autoClear;
	try {
		renderer.autoClear = false;
		renderer.render(scene, camera);
	} finally {
		renderer.autoClear = clear;
	}
}
