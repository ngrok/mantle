"use client";

import { createContext } from "react";

/**
 * Registers one reveal of streamed text, such as a `Markdown` answer that
 * still shows its text after `streaming` turned `false`. It returns the
 * function that ends the registration. `Chat.Root` sets it, so it can hold its
 * "Answer ended." announcement until each reveal in it ends.
 * Internal to mantle.
 */
const RevealTrackerContext = createContext<(() => () => void) | null>(null);

export {
	//,
	RevealTrackerContext,
};
