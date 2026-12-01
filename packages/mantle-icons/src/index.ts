/**
 * The root entry holds the shared icon factory and types, not the icons.
 * Import each icon from its own module, such as
 * `@ngrok/mantle-icons/Check`, so a bundle holds only the icons and
 * weights it renders.
 */
export {
	//,
	createIcon,
} from "./create-icon.js";

export type {
	//,
	Icon,
	IconProps,
	IconWeight,
} from "./create-icon.js";
