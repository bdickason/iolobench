// Work in bitmap space so a model unit has the same scale along both axes.
export function uvPixelSize(texture) {
	return texture && texture.width && texture.display_height
		? [texture.getUVWidth() / texture.width, texture.getUVHeight() / texture.display_height]
		: [1, 1];
}
