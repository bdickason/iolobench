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

export async function waitForProjectSaves() {
	while (pending.size) await Promise.all(pending.values());
}
