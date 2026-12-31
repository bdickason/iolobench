// Shared by Texture Template and Generate UV Layout. Explicit seams take
// precedence over the local bend and the total bend from the seed face.
export function canJoinFaces(seed, face, next, seam, options = {}) {
	if (seam == 'divide') return false;
	if (seam == 'join') return true;
	return face.getAngleTo(next) <= (options.max_edge_angle || 36) &&
		seed.getAngleTo(next) <= (options.max_island_angle || 45);
}
