import { THREE } from '../lib/libs';

// Keep the source material intact. All faded draws of a shader share one variant,
// including its live texture, lighting and clipping uniforms.
const surfaceTypes = new Set();
const variants = new WeakMap();
const previews = new WeakMap();

function fadedMaterial(source, state) {
	if (!source) return source;
	const cache = source.isShaderMaterial ? variants : state.standard;
	let material = cache.get(source);
	if (!material) {
		if (source.isShaderMaterial) {
			material = new THREE.ShaderMaterial();
			THREE.Material.prototype.copy.call(material, source);
			material.vertexShader = source.vertexShader;
			material.fragmentShader = `
				#define main originalMain
				${source.fragmentShader}
				#undef main
				uniform float nodeOpacity;
				void main() {
					originalMain();
					gl_FragColor.a *= nodeOpacity;
				}`;
			material.uniforms = {...source.uniforms, nodeOpacity: {value: 1}};
			material.defines = source.defines;
			material.clipping = source.clipping;
			material.map = source.map;
		} else {
			// Built-in materials upload opacity only when switching materials.
			material = source.clone();
			if (source.alphaTest) {
				// Three tests the combined alpha. Keep the cutoff relative to
				// texture alpha without recompiling for each fade value.
				material.onBeforeCompile = shader => {
					shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>',
						'if (diffuseColor.a < ALPHATEST * opacity) discard;');
				};
			}
		}
		material.transparent = true;
		material.depthWrite = false;
		cache.set(source, material);
		if (source.isShaderMaterial) {
			function dispose() {
				source.removeEventListener('dispose', dispose);
				cache.delete(source);
				material.dispose();
			}
			source.addEventListener('dispose', dispose);
		}
	}
	return material;
}

function setDrawOpacity(renderer, scene, camera, geometry, material, group) {
	const state = previews.get(this);
	state.before.call(this, renderer, scene, camera, geometry, material, group);
	if (material.uniforms?.nodeOpacity) {
		material.uniforms.nodeOpacity.value = state.alpha;
		material.uniformsNeedUpdate = true;
	}
}

function updateSurface(element, alpha) {
	const mesh = element.mesh;
	if (!mesh?.material) return;
	let state = previews.get(mesh);
	if (alpha >= 1) {
		if (state && mesh.onBeforeRender === setDrawOpacity) {
			if (mesh.material === state.faded) mesh.material = state.source;
			mesh.onBeforeRender = state.before;
		}
		return;
	}
	if (!state) {
		state = {standard: new Map(), before: mesh.onBeforeRender};
		mesh.geometry.addEventListener('dispose', () => {
			for (const material of state.standard.values()) material.dispose();
			state.standard.clear();
		});
		previews.set(mesh, state);
	}
	if (mesh.material !== state.faded && mesh.material !== state.source) {
		state.source = mesh.material;
		state.faded = Array.isArray(state.source)
			? state.source.map(source => fadedMaterial(source, state))
			: fadedMaterial(state.source, state);
	}
	mesh.material = state.faded;
	mesh.onBeforeRender = setDrawOpacity;
	state.alpha = alpha;
	if (Array.isArray(state.source)) {
		for (let i = 0; i < state.source.length; i++) {
			updateMaterial(state.source[i], state.faded[i], alpha);
		}
	} else {
		updateMaterial(state.source, state.faded, alpha);
	}
}

function updateMaterial(source, material, alpha) {
	if (!source) return;
	material.side = source.side;
	material.blending = source.blending;
	if (!source.isShaderMaterial) material.opacity = source.opacity * alpha;
}

function localAlpha(node) {
	return (node.mesh?.previewOpacity ?? node.opacity ?? 100) / 100;
}

export function updateOpacity(nodes = Outliner.root, inherited = 1) {
	for (const node of nodes) {
		const alpha = inherited * localAlpha(node);
		if (surfaceTypes.has(node.constructor)) updateSurface(node, alpha);
		if (node.children) updateOpacity(node.children, alpha);
	}
}

export function registerOpacity() {
	for (const type of [Cube, Mesh, Group]) {
		new Property(type, 'number', 'opacity', {
			default: 100,
			merge(node, data) {
				if (Number.isFinite(data.opacity)) node.opacity = Math.clamp(data.opacity, 0, 100);
			}
		});
	}
	// Non-keyable surfaces still inherit a parent group's fade.
	for (const type of [Cube, Mesh, Billboard, TextureMesh, GeneratedItemMesh, SplineMesh]) {
		surfaceTypes.add(type);
		type.preview_controller.on('update_faces', ({element}) => {
			let alpha = localAlpha(element);
			for (let parent = element.parent; parent && parent !== 'root'; parent = parent.parent) {
				alpha *= localAlpha(parent);
			}
			updateSurface(element, alpha);
		});
	}
	Blockbench.on('load_undo_save finished_edit', ({aspects, save}) => {
		if (save || aspects?.outliner || aspects?.groups || aspects?.elements) updateOpacity();
	});
}

// This Three.js version sorts transparent draws by pivot. Cubes often share a
// pivot, so use their projected geometry centers while fading.
export function transparentSort(preview) {
	const center = new THREE.Vector3();
	function depth(item) {
		if (item.object.onBeforeRender !== setDrawOpacity) return item.z;
		const geometry = item.geometry;
		if (!geometry.boundingSphere) geometry.computeBoundingSphere();
		return center.copy(geometry.boundingSphere.center)
			.applyMatrix4(item.object.matrixWorld).project(preview.camera).z;
	}
	return (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder ||
		depth(b) - depth(a) || a.id - b.id;
}
