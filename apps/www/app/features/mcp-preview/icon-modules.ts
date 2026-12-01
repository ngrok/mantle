/**
 * A loader for each `@ngrok/mantle-icons` module, by its subpath, such as `Trash` and `TrashBold`.
 * Why lazy: a prototype loads only the icons it imports, each one its own small chunk.
 */
const loaders = import.meta.glob<Record<string, unknown>>(
	"../../../node_modules/@ngrok/mantle-icons/dist/icons/*.js",
);

const icons: Record<string, () => Promise<Record<string, unknown>>> = Object.fromEntries(
	Object.entries(loaders).map(([path, load]) => [
		path.slice(path.lastIndexOf("/") + 1, -".js".length),
		load,
	]),
);

export {
	//,
	icons,
};
