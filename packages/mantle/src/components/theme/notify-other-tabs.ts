"use client";

import type { Theme } from "./themes.js";

/**
 * Notifies other open tabs (same origin) that the theme changed.
 *
 * Prefers a shared {@link BroadcastChannel} for immediate, reliable delivery.
 * Falls back to writing a unique “ping” value to `localStorage`, which triggers
 * the cross-tab `storage` event. Both mechanisms only work across the same origin.
 *
 * A timestamp in the ping value makes every write a new value, so the event fires.
 *
 * @remarks
 * - Same-origin only: BroadcastChannel and the `storage` event do not cross subdomains
 *   or different schemes/ports. For cross-subdomain sync, use a postMessage hub or server push.
 * - Fire-and-forget: it swallows every error on purpose.
 * - Receivers should ignore a message no newer than their last change, apply the
 *   sent theme when it is a known theme value, and else read the cookie. Why not the
 *   cookie first: Firefox and WebKit can deliver the message before the receiving
 *   tab sees the sender's cookie write.
 * - Send only after the cookie write took, so no tab adopts a theme that was not stored.
 *
 * @example
 * // Sender (inside your setter)
 * notifyOtherTabs(nextTheme, {
 *   broadcastChannel: broadcastChannelRef.current,
 *   pingKey: `${storageKey}__ping`,
 *   timestamp: Date.now(),
 * });
 *
 * @example
 * // Receiver (setup once per tab)
 * const bc = new BroadcastChannel(storageKey);
 * bc.onmessage = (e) => syncTheme(e.data);
 * window.addEventListener('storage', (e) => {
 *   if (e.key === `${storageKey}__ping`) syncTheme(JSON.parse(e.newValue ?? "{}"));
 * });
 */
function notifyOtherTabs(
	theme: Theme,
	options: {
		broadcastChannel: BroadcastChannel | null;
		pingKey: `${string}__ping`;
		/** When the change happened. A receiver ignores a message no newer than its last change. */
		timestamp: number;
	},
) {
	const { broadcastChannel, pingKey, timestamp } = options;

	try {
		if (broadcastChannel) {
			// oxlint-disable unicorn/require-post-message-target-origin -- Why: BroadcastChannel.postMessage has no `targetOrigin` parameter, unlike Window.postMessage. A block, because the rule reports the closing line of the call.
			broadcastChannel.postMessage({ theme, timestamp, stored: true });
			// oxlint-enable unicorn/require-post-message-target-origin
			return;
		}
	} catch {
		// silently swallow errors
	}

	// Why a separate ping key: the cookie stays the source of truth for the theme.
	try {
		localStorage.setItem(pingKey, JSON.stringify({ theme, timestamp, stored: true }));
	} catch {
		// silently swallow errors
	}
}

/**
 * Closes the cross-tab channel. Swallows the error a channel in a torn-down
 * iframe throws, so the rest of the unsubscribe still runs.
 *
 * Why a module function: when a `try` inside a component holds a value block
 * (optional chaining, a ternary, or `&&`/`??`), React Compiler skips the whole
 * component. An `if` statement inside a `try` compiles, so the `BroadcastChannel`
 * feature test stays in the subscription. This `try` therefore lives outside
 * `ThemeProvider`.
 */
function closeBroadcastChannel(channel: BroadcastChannel | null) {
	if (channel == null) {
		return;
	}

	try {
		channel.close();
	} catch {
		// silently swallow errors
	}
}

export {
	//,
	closeBroadcastChannel,
	notifyOtherTabs,
};
