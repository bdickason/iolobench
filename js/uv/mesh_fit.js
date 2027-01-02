import {uvPixelSize} from "./mesh_coordinates";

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
