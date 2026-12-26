import { fs, PathModule } from '../native_apis';
import type { ModelProject } from './project';

// Menu actions are normally fire-and-forget. Keep the same promise available
// to the close flow, including while a texture or format picker is open.
const pending = new Map<ModelProject, Promise<void>>();

export function trackProjectSave(save: (project: ModelProject) => Promise<void>) {
	return function() {
		const project = Project;
		const active = pending.get(project);
		if (active) return active;

		const version = project.editVersion;
		const work = save(project).finally(() => {
			pending.delete(project);
			// A late completion must not mark a newer edit as written.
			if (project.saved && project.editVersion !== version) project.saved = false;
		});
		pending.set(project, work);
		// Menu triggers don't await click(). Awaiting callers still see failures.
		work.catch(error => console.error('Project save failed', error));
		return work;
	}
}

// Capture the active scene immediately. Only the file work waits for earlier
// saves to the same destination, even if their encoders finish out of order.
const exportsByPath = new Map<string, Promise<void>>();

export function exportGltfOnSave(path: string) {
	const previous = exportsByPath.get(path);
	const work = writeGltf(path, previous).catch(error => {
		console.error('glTF export failed', path, error);
		Blockbench.showToastNotification({
			id: 'gltf_save_error', icon: 'warning', expire: 6000,
			text: `Could not export ${PathModule.basename(path)}`
		});
	}).finally(() => {
		if (exportsByPath.get(path) === work) exportsByPath.delete(path);
	});
	exportsByPath.set(path, work);
}

async function writeGltf(path: string, previous?: Promise<void>) {
	let content: string;
	try {
		content = await Codecs.gltf.compile({on_save: true, encoding: 'ascii', embed_textures: true, animations: true});
	} finally {
		await previous;
	}
	const temp = PathModule.join(PathModule.dirname(path), `.${guid()}.tmp`);
	try {
		await fs.promises.writeFile(temp, content, {flag: 'wx'});
		await fs.promises.rename(temp, path);
	} catch (error) {
		if (error.code !== 'EEXIST') await fs.promises.unlink(temp).catch(() => {});
		throw error;
	}
}

export async function waitForProjectSaves() {
	while (pending.size || exportsByPath.size) {
		await Promise.all([...pending.values(), ...exportsByPath.values()]);
	}
}
