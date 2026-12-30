import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactElement } from "react";
import { Suspense, use, useEffect, useLayoutEffect } from "react";
import type { Root } from "react-dom/client";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { parseSync, Visitor } from "oxc-parser";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { mockMatchMedia } from "../../test-utils/mock-match-media.js";
import { canUseDOM } from "../../utils/can-use-dom.js";
import { getInitialHtmlThemeProps } from "./initial-html-theme-props.js";
import { PreventWrongThemeFlashScript } from "./prevent-wrong-theme-flash-script.js";
import { themeCookieDomain } from "./theme-cookie-domain.js";
import { ThemeProvider, useAppliedTheme, useTheme } from "./theme-provider.js";
import {
	extractThemeCookie,
	getStoredTheme,
	preventWrongThemeFlashScriptContent,
} from "./theme-storage.js";
import { resolvedThemes, themes, type Theme } from "./themes.js";

// Why: the effect count is the one observable trace of a provider that lets a
// server-first framework, such as ebi, skip the React start on a page with no handlers.
vi.mock("react", async (importOriginal) => {
	const react = await importOriginal<{
		useEffect: typeof useEffect;
		useLayoutEffect: typeof useLayoutEffect;
	}>();
	// Why new wrappers and not `{ spy: true }`: an autospy patches React's shared
	// export, and the next unit file in the worker inherits the spies.
	return {
		...react,
		useEffect: vi.fn<typeof react.useEffect>(react.useEffect),
		useLayoutEffect: vi.fn<typeof react.useLayoutEffect>(react.useLayoutEffect),
	};
});

const THEME_COOKIE = "mantle-ui-theme";
const PREFERS_DARK = "(prefers-color-scheme: dark)";

/**
 * The theme layer writes onto the shared `<html>` element and the document
 * cookie, so every test undoes both.
 * `resolvedThemes` rather than a local list: a new theme must be cleaned up
 * too, or it leaks into the next test.
 */
function resetRootTheme() {
	const html = document.documentElement;
	html.classList.remove(...resolvedThemes);
	html.removeAttribute("data-theme");
	html.removeAttribute("data-applied-theme");
	Reflect.deleteProperty(html, "mantleForcedTheme");
	Reflect.deleteProperty(html, "mantleThemeChangedAt");
	Reflect.deleteProperty(html, "mantleThemeListeners");
	document.cookie = `${THEME_COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
}

afterEach(() => {
	resetRootTheme();
	openTestChannels.clear();
});

/**
 * Renders on the server path. happy-dom defines `window`, so `canUseDOM()`
 * returns true. The `window` stub routes the initializer to `ssrCookie`.
 */
function renderOnServer(element: ReactElement): string {
	vi.stubGlobal("window", undefined);
	try {
		return renderToString(element);
	} finally {
		vi.unstubAllGlobals();
	}
}

/**
 * Calls `getInitialHtmlThemeProps` as the server does: with no `window`.
 */
function htmlThemePropsOnServer(options: Parameters<typeof getInitialHtmlThemeProps>[0]) {
	vi.stubGlobal("window", undefined);
	try {
		return getInitialHtmlThemeProps(options);
	} finally {
		vi.unstubAllGlobals();
	}
}

/**
 * Prints the context theme and the resolved theme, so a server render and a
 * hydration render compare by their markup.
 */
function ThemeProbe() {
	const [theme] = useTheme();
	const appliedTheme = useAppliedTheme();
	return <span>{`theme=${theme} applied=${appliedTheme}`}</span>;
}

/**
 * Exposes the provider's context tuple: the current theme as text plus one
 * button per theme that drives the setter, so tests go through the public path.
 */
function ThemeControls() {
	const [theme, setTheme] = useTheme();

	return (
		<>
			<output data-testid="current-theme">{theme}</output>
			{themes.map((value) => (
				<button key={value} onClick={() => setTheme(value)} type="button">
					{value}
				</button>
			))}
		</>
	);
}

/** The resolved-theme classes on `<html>`: the CSS-selector contract. */
function appliedThemeClasses(): string[] {
	return resolvedThemes.filter((theme) => document.documentElement.classList.contains(theme));
}

/** The theme cookie pair currently in `document.cookie`, if any. */
function readThemeCookie(): string | undefined {
	return document.cookie
		.split(";")
		.map((part) => part.trim())
		.find((part) => part.startsWith(`${THEME_COOKIE}=`));
}

/** The stand-ins that receive the flash script's `window` and `document` listeners. */
type FlashScriptTargets = { windowEvents: EventTarget; documentEvents: EventTarget };

/**
 * Runs the inline flash script the way the browser runs it: the real
 * stringified source. Why the stand-ins: the script installs its listeners on
 * `window` and `document` once per page, and the unit files share one window.
 * The test fires its events on the returned targets instead, and the
 * script's channel is a {@link TestBroadcastChannel}.
 */
function runFlashScript(forceTheme?: "light" | "dark"): FlashScriptTargets {
	const windowEvents = new EventTarget();
	const documentEvents = new EventTarget();
	const documentStandIn = {
		get cookie() {
			return document.cookie;
		},
		get documentElement() {
			return document.documentElement;
		},
		get visibilityState() {
			return document.visibilityState;
		},
		addEventListener: documentEvents.addEventListener.bind(documentEvents),
	};
	Reflect.apply(
		new Function(
			"window",
			"document",
			"BroadcastChannel",
			preventWrongThemeFlashScriptContent(forceTheme),
		),
		undefined,
		[windowEvents, documentStandIn, TestBroadcastChannel],
	);
	return { windowEvents, documentEvents };
}

const openTestChannels = new Set<TestBroadcastChannel>();

/**
 * Same-process `BroadcastChannel` stand-in: `postMessage` delivers synchronously
 * to every other open channel with the same name. Node's real implementation
 * delivers asynchronously and process-wide, so a provider in another test file
 * could hear this file's theme traffic.
 */
class TestBroadcastChannel extends EventTarget {
	readonly name: string;

	constructor(name: string) {
		super();
		this.name = name;
		openTestChannels.add(this);
	}

	postMessage(data: unknown) {
		for (const channel of openTestChannels) {
			if (channel !== this && channel.name === this.name) {
				channel.dispatchEvent(Object.assign(new Event("message"), { data }));
			}
		}
	}

	close() {
		openTestChannels.delete(this);
	}
}

describe("useTheme", () => {
	test("throws outside a ThemeProvider instead of returning a no-op setter", () => {
		expect(() => renderHook(() => useTheme())).toThrow(
			"useTheme must be used within a ThemeProvider",
		);
	});

	test("returns the provider's theme tuple inside a ThemeProvider", () => {
		mockMatchMedia({});
		const { result } = renderHook(() => useTheme(), {
			wrapper: ({ children }) => <ThemeProvider>{children}</ThemeProvider>,
		});
		expect(result.current[0]).toBe("system");

		act(() => {
			result.current[1]("light");
		});
		expect(result.current[0]).toBe("light");
	});
});

describe("getStoredTheme", () => {
	test.each([
		{ cookie: `${THEME_COOKIE}=dark`, expected: "dark" },
		{ cookie: `session=abc; ${THEME_COOKIE}=light; other=1`, expected: "light" },
		// a retired high-contrast value keeps its base theme
		{ cookie: `${THEME_COOKIE}=light-high-contrast`, expected: "light" },
		{ cookie: `${THEME_COOKIE}=dark-high-contrast`, expected: "dark" },
		// an inherited object member is not a theme
		{ cookie: `${THEME_COOKIE}=constructor`, expected: "system" },
		// percent-encoded values are decoded before validation
		{ cookie: `${THEME_COOKIE}=%64ark`, expected: "dark" },
		// a cookie whose name merely ends with the key must not be mistaken for it
		{ cookie: `x-${THEME_COOKIE}=dark`, expected: "system" },
		{ cookie: `${THEME_COOKIE}=purple`, expected: "system" },
		{ cookie: `${THEME_COOKIE}=`, expected: "system" },
		// malformed percent-encoding makes decodeURIComponent throw
		{ cookie: `${THEME_COOKIE}=%E0%A4%A`, expected: "system" },
		{ cookie: "session=abc123; other=value", expected: "system" },
		{ cookie: "", expected: "system" },
		{ cookie: null, expected: "system" },
		{ cookie: undefined, expected: "system" },
	])("given cookie $cookie returns $expected", ({ cookie, expected }) => {
		expect(getStoredTheme({ cookie })).toBe(expected);
	});
});

describe("extractThemeCookie", () => {
	test.each([
		{ header: `${THEME_COOKIE}=dark`, expected: `${THEME_COOKIE}=dark` },
		// exact equality is the point: session and HttpOnly cookies must not travel into loader data
		{
			header: `session=abc; ${THEME_COOKIE}=dark; csrf=xyz`,
			expected: `${THEME_COOKIE}=dark`,
		},
		{
			header: `  ${THEME_COOKIE}=light-high-contrast  `,
			expected: `${THEME_COOKIE}=light-high-contrast`,
		},
		{ header: `x-${THEME_COOKIE}=dark`, expected: undefined },
		{ header: "session=abc", expected: undefined },
		{ header: "", expected: undefined },
		{ header: null, expected: undefined },
		{ header: undefined, expected: undefined },
	])("given header $header returns $expected", ({ header, expected }) => {
		expect(extractThemeCookie(header)).toBe(expected);
	});
});

describe("themeCookieDomain", () => {
	test.each([
		{ hostname: "ngrok.com", expected: ".ngrok.com" },
		{ hostname: "dashboard.ngrok.com", expected: ".ngrok.com" },
		{ hostname: "ngrok.ai", expected: ".ngrok.ai" },
		{ hostname: "app.ngrok.ai", expected: ".ngrok.ai" },
		// a lookalike host must not get a cookie scoped to an ngrok site
		{ hostname: "notngrok.ai", expected: undefined },
		{ hostname: "ngrok.ai.example.com", expected: undefined },
		{ hostname: "localhost", expected: undefined },
	])("given $hostname returns $expected", ({ hostname, expected }) => {
		expect(themeCookieDomain(hostname)).toBe(expected);
	});
});

describe("ssrCookie seeds the server render", () => {
	test("the server render resolves the stored theme from ssrCookie", () => {
		const html = renderOnServer(
			<ThemeProvider ssrCookie={`${THEME_COOKIE}=dark`}>
				<ThemeProbe />
			</ThemeProvider>,
		);

		expect(html).toContain("theme=dark applied=dark");
	});

	// Why the first render: the mount effect re-reads `document.cookie` and repairs
	// the state, so a post-mount assertion cannot see which source seeded it.
	test("the client seeds from document.cookie, not ssrCookie, on its first render", () => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		const seen: Theme[] = [];
		function RecordTheme() {
			seen.push(useTheme()[0]);
			return null;
		}

		render(
			<ThemeProvider ssrCookie={`${THEME_COOKIE}=light`}>
				<RecordTheme />
			</ThemeProvider>,
		);

		expect(seen[0]).toBe("dark");
	});

	test("hydrates without a mismatch when ssrCookie and document.cookie agree", () => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		const app = (
			<ThemeProvider ssrCookie={`${THEME_COOKIE}=dark`}>
				<ThemeProbe />
			</ThemeProvider>
		);
		const container = document.createElement("div");
		container.innerHTML = renderOnServer(app);
		document.body.append(container);
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
		const onRecoverableError = vi.fn<(error: unknown) => void>();

		let root: Root | undefined;
		act(() => {
			root = hydrateRoot(container, app, { onRecoverableError });
		});

		expect(onRecoverableError).toHaveBeenCalledTimes(0);
		expect(consoleError).toHaveBeenCalledTimes(0);
		expect(container.textContent).toBe("theme=dark applied=dark");

		act(() => {
			root?.unmount();
		});
		container.remove();
	});

	// Why: a prerendered page has no request, so the server renders `"system"`
	// while the client cookie holds the stored theme.
	test.each([
		{ cookie: "dark", prefersDark: false, expected: "theme=dark applied=dark" },
		{ cookie: undefined, prefersDark: true, expected: "theme=system applied=dark" },
	])(
		"hydrates without a mismatch with no ssrCookie, then shows the client theme (cookie $cookie, OS dark $prefersDark)",
		({ cookie, prefersDark, expected }) => {
			const app = (
				<ThemeProvider>
					<ThemeProbe />
				</ThemeProvider>
			);
			const container = document.createElement("div");
			container.innerHTML = renderOnServer(app);
			expect(container.textContent).toBe("theme=system applied=light");
			document.body.append(container);
			mockMatchMedia({ [PREFERS_DARK]: prefersDark });
			if (cookie != null) {
				document.cookie = `${THEME_COOKIE}=${cookie}; path=/`;
			}
			const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
			const onRecoverableError = vi.fn<(error: unknown) => void>();

			let root: Root | undefined;
			act(() => {
				root = hydrateRoot(container, app, { onRecoverableError });
			});

			expect(onRecoverableError).toHaveBeenCalledTimes(0);
			expect(consoleError).toHaveBeenCalledTimes(0);
			expect(container.textContent).toBe(expected);

			act(() => {
				root?.unmount();
			});
			container.remove();
		},
	);

	test("with no ssrCookie, shows the client theme and a click at once, and keeps the server HTML of a boundary that still loads", async () => {
		const { promise, resolve } = Promise.withResolvers<undefined>();
		// Why `canUseDOM`: the server render stubs `window` away, so the server renders
		// the text and the hydration render suspends until the test resolves the promise.
		function Pending() {
			const [theme] = useTheme();
			if (canUseDOM()) {
				use(promise);
			}
			return <p>{`pending theme=${theme}`}</p>;
		}
		const app = (
			<ThemeProvider>
				<ThemeProbe />
				<ThemeControls />
				<Suspense fallback={null}>
					<Pending />
				</Suspense>
			</ThemeProvider>
		);
		const container = document.createElement("div");
		container.innerHTML = renderOnServer(app);
		const serverParagraph = container.querySelector("p");
		document.body.append(container);
		mockMatchMedia({ [PREFERS_DARK]: false });
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		const onRecoverableError = vi.fn<(error: unknown) => void>();

		let root: Root | undefined;
		await act(async () => {
			root = hydrateRoot(container, app, { onRecoverableError });
		});

		expect(container.querySelector("span")?.textContent).toBe("theme=dark applied=dark");
		expect(container.querySelector("p")).toBe(serverParagraph);

		await act(async () => {
			fireEvent.click(screen.getByRole("button", { name: "light" }));
		});

		expect(container.querySelector("span")?.textContent).toBe("theme=light applied=light");
		expect(container.querySelector("p")).toBe(serverParagraph);

		await act(async () => {
			resolve(undefined);
			await promise;
		});

		expect(onRecoverableError).toHaveBeenCalledTimes(0);
		expect(container.querySelector("p")).toBe(serverParagraph);
		expect(serverParagraph?.textContent).toBe("pending theme=light");

		act(() => {
			root?.unmount();
		});
		container.remove();
	});
});

test("ThemeProvider registers no effect on the server, so it does not make the page start React", () => {
	renderOnServer(
		<ThemeProvider ssrCookie={`${THEME_COOKIE}=dark`}>
			<ThemeProbe />
		</ThemeProvider>,
	);
	expect(useEffect).toHaveBeenCalledTimes(0);
	expect(useLayoutEffect).toHaveBeenCalledTimes(0);
});

describe("ThemeProvider applies and persists a selection", () => {
	beforeEach(() => {
		vi.stubGlobal("BroadcastChannel", TestBroadcastChannel);
	});

	afterEach(() => {
		openTestChannels.clear();
	});

	test("writes the resolved theme class, both data attributes, and the cookie", async () => {
		mockMatchMedia({});
		const user = userEvent.setup();
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);

		await user.click(screen.getByRole("button", { name: "dark" }));

		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");
		expect(appliedThemeClasses()).toEqual(["dark"]);
		expect(document.documentElement.dataset.theme).toBe("dark");
		expect(document.documentElement.dataset.appliedTheme).toBe("dark");
		expect(readThemeCookie()).toBe(`${THEME_COOKIE}=dark`);
	});

	test("removes the previously applied theme class when the selection changes", async () => {
		mockMatchMedia({});
		const user = userEvent.setup();
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);

		await user.click(screen.getByRole("button", { name: "dark" }));
		await user.click(screen.getByRole("button", { name: "light" }));

		// Exactly one theme class may be present, or two theme blocks fight over `<html>`.
		expect(appliedThemeClasses()).toEqual(["light"]);
		expect(document.documentElement.dataset.appliedTheme).toBe("light");
		expect(readThemeCookie()).toBe(`${THEME_COOKIE}=light`);
	});

	test("resolves a system selection against the OS media queries", async () => {
		mockMatchMedia({ [PREFERS_DARK]: true });
		const user = userEvent.setup();
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);

		await user.click(screen.getByRole("button", { name: "light" }));
		expect(appliedThemeClasses()).toEqual(["light"]);

		await user.click(screen.getByRole("button", { name: "system" }));

		expect(screen.getByTestId("current-theme")).toHaveTextContent("system");
		expect(appliedThemeClasses()).toEqual(["dark"]);
		expect(document.documentElement.dataset.theme).toBe("system");
		expect(document.documentElement.dataset.appliedTheme).toBe("dark");
		// The stored preference stays "system"; only the applied theme is resolved.
		expect(readThemeCookie()).toBe(`${THEME_COOKIE}=system`);
	});

	test("re-resolves the system theme when the OS preference changes", () => {
		const media = mockMatchMedia({});
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);
		expect(appliedThemeClasses()).toEqual(["light"]);

		act(() => {
			media.setMatches(PREFERS_DARK, true);
		});

		expect(appliedThemeClasses()).toEqual(["dark"]);
		expect(document.documentElement.dataset.appliedTheme).toBe("dark");
		expect(document.documentElement.dataset.theme).toBe("system");
	});
});

describe("ThemeProvider syncs across tabs and restores", () => {
	beforeEach(() => {
		mockMatchMedia({});
		vi.stubGlobal("BroadcastChannel", TestBroadcastChannel);
	});

	afterEach(() => {
		openTestChannels.clear();
	});

	test("a storage ping from another tab re-reads the theme from the cookie", () => {
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);
		expect(screen.getByTestId("current-theme")).toHaveTextContent("system");

		// Another tab persisted a selection and pinged the fallback storage key.
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		fireEvent(window, new StorageEvent("storage", { key: `${THEME_COOKIE}__ping` }));

		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");
		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	test("a storage ping applies the sent theme before this tab sees the cookie", () => {
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);

		fireEvent(
			window,
			new StorageEvent("storage", {
				key: `${THEME_COOKIE}__ping`,
				newValue: JSON.stringify({ theme: "dark", timestamp: 1, stored: true }),
			}),
		);

		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");
		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	test("ignores storage events for unrelated keys", () => {
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);

		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		fireEvent(window, new StorageEvent("storage", { key: THEME_COOKIE }));

		expect(screen.getByTestId("current-theme")).toHaveTextContent("system");
		expect(appliedThemeClasses()).toEqual(["light"]);
	});

	test("a broadcast message applies the sent theme before this tab sees the cookie", () => {
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);
		const otherTab = new BroadcastChannel(THEME_COOKIE);

		// An older mantle in another tab posted a retired theme. Why no cookie write:
		// Firefox can deliver the message before this tab sees the sender's cookie.
		act(() => {
			// oxlint-disable-next-line unicorn/require-post-message-target-origin -- Why: BroadcastChannel.postMessage takes no targetOrigin, unlike Window.postMessage.
			otherTab.postMessage({ theme: "dark-high-contrast", timestamp: 1, stored: true });
		});
		otherTab.close();

		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");
		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	test("a broadcast message with an unknown theme reads the cookie", () => {
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);
		const otherTab = new BroadcastChannel(THEME_COOKIE);
		document.cookie = `${THEME_COOKIE}=dark; path=/`;

		act(() => {
			// oxlint-disable-next-line unicorn/require-post-message-target-origin -- Why: BroadcastChannel.postMessage takes no targetOrigin, unlike Window.postMessage.
			otherTab.postMessage({ theme: "purple", timestamp: 1, stored: true });
		});
		otherTab.close();

		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");
		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	test("a broadcast message older than this tab's own newer choice changes nothing", async () => {
		const user = userEvent.setup();
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);
		const otherTab = new BroadcastChannel(THEME_COOKIE);

		// Another tab picked light before this tab picked dark, and its message comes late.
		const sentBeforeThisChoice = Date.now();
		await user.click(screen.getByRole("button", { name: "dark" }));
		act(() => {
			// oxlint-disable-next-line unicorn/require-post-message-target-origin -- Why: BroadcastChannel.postMessage takes no targetOrigin, unlike Window.postMessage.
			otherTab.postMessage({ theme: "light", timestamp: sentBeforeThisChoice - 1, stored: true });
		});
		otherTab.close();

		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");
		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	test("broadcasts the new theme to other tabs when the setter runs", async () => {
		const messages: unknown[] = [];
		const otherTab = new BroadcastChannel(THEME_COOKIE);
		otherTab.addEventListener("message", (event) => {
			messages.push(event.data);
		});
		const user = userEvent.setup();
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);

		await user.click(screen.getByRole("button", { name: "dark" }));
		otherTab.close();

		expect(messages).toHaveLength(1);
		expect(messages[0]).toMatchObject({ theme: "dark" });
	});

	test("a provider that mounts after the flash script applied a message ignores an older one", () => {
		runFlashScript();
		const otherTab = new BroadcastChannel(THEME_COOKIE);
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		// oxlint-disable-next-line unicorn/require-post-message-target-origin -- Why: BroadcastChannel.postMessage takes no targetOrigin, unlike Window.postMessage.
		otherTab.postMessage({ theme: "dark", timestamp: 2000, stored: true });
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);

		act(() => {
			// oxlint-disable-next-line unicorn/require-post-message-target-origin -- Why: BroadcastChannel.postMessage takes no targetOrigin, unlike Window.postMessage.
			otherTab.postMessage({ theme: "light", timestamp: 1000, stored: true });
		});
		otherTab.close();

		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");
		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	test("a message from an older mantle with no `stored` flag reads the cookie", () => {
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);
		const otherTab = new BroadcastChannel(THEME_COOKIE);
		document.cookie = `${THEME_COOKIE}=dark; path=/`;

		// Why: an older sender broadcasts even when its cookie write was dropped.
		act(() => {
			// oxlint-disable-next-line unicorn/require-post-message-target-origin -- Why: BroadcastChannel.postMessage takes no targetOrigin, unlike Window.postMessage.
			otherTab.postMessage({ theme: "light", timestamp: Date.now() });
		});
		otherTab.close();

		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");
		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	test("every provider in the document applies a change from another tab", () => {
		render(
			<>
				<ThemeProvider>
					<ThemeControls />
				</ThemeProvider>
				<ThemeProvider>
					<ThemeControls />
				</ThemeProvider>
			</>,
		);

		fireEvent(
			window,
			new StorageEvent("storage", {
				key: `${THEME_COOKIE}__ping`,
				newValue: JSON.stringify({ theme: "dark", timestamp: Date.now(), stored: true }),
			}),
		);

		expect(screen.getAllByTestId("current-theme").map((output) => output.textContent)).toEqual([
			"dark",
			"dark",
		]);
	});

	test("orders two changes in one clock tick, so other tabs keep the second", async () => {
		const timestamps: unknown[] = [];
		const otherTab = new BroadcastChannel(THEME_COOKIE);
		otherTab.addEventListener("message", (event) => {
			const data: unknown = event.data;
			timestamps.push(
				typeof data === "object" && data != null && "timestamp" in data
					? data.timestamp
					: undefined,
			);
		});
		vi.spyOn(Date, "now").mockReturnValue(5000);
		const user = userEvent.setup();
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);

		await user.click(screen.getByRole("button", { name: "dark" }));
		await user.click(screen.getByRole("button", { name: "light" }));
		otherTab.close();

		const [first, second] = timestamps;
		expect(timestamps).toHaveLength(2);
		// Why the type check: the receivers order stored changes only by a numeric timestamp.
		expect([typeof first, typeof second]).toEqual(["number", "number"]);
		expect(Number(second)).toBeGreaterThan(Number(first));
	});

	test("does not tell other tabs about a theme the cookie did not store", async () => {
		const messages: unknown[] = [];
		const otherTab = new BroadcastChannel(THEME_COOKIE);
		otherTab.addEventListener("message", (event) => {
			messages.push(event.data);
		});
		const user = userEvent.setup();
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);
		// Why a setter that drops the write: a browser can refuse a cookie with no error.
		vi.spyOn(document, "cookie", "set").mockImplementation(() => {});

		await user.click(screen.getByRole("button", { name: "dark" }));
		otherTab.close();

		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");
		expect(messages).toHaveLength(0);
	});

	test("a bfcache restore re-reads the theme from the cookie", () => {
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);

		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		fireEvent(window, new Event("pageshow"));

		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");
		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	test("returning to the tab re-reads the theme from the cookie", () => {
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);

		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		fireEvent(document, new Event("visibilitychange"));

		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");
		expect(appliedThemeClasses()).toEqual(["dark"]);
	});
});

describe("ThemeProvider degrades a retired high-contrast cookie", () => {
	test.each([
		{ stored: "light-high-contrast", expected: "light" },
		{ stored: "dark-high-contrast", expected: "dark" },
	])("reads $stored as $expected and rewrites the cookie on mount", ({ stored, expected }) => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=${stored}; path=/`;

		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);

		expect(screen.getByTestId("current-theme")).toHaveTextContent(expected);
		expect(appliedThemeClasses()).toEqual([expected]);
		expect(readThemeCookie()).toBe(`${THEME_COOKIE}=${expected}`);
	});

	test("leaves an unknown cookie value alone", () => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=purple; path=/`;

		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);

		expect(screen.getByTestId("current-theme")).toHaveTextContent("system");
		expect(readThemeCookie()).toBe(`${THEME_COOKIE}=purple`);
	});
});

test("ThemeProvider closes the cross-tab channel once on unmount and survives a close() that throws", () => {
	mockMatchMedia({});
	const close = vi.fn<() => void>(() => {
		throw new Error("channel already closed");
	});
	class ThrowingBroadcastChannel {
		close = close;
		addEventListener() {}
	}
	vi.stubGlobal("BroadcastChannel", ThrowingBroadcastChannel);
	const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

	const { unmount } = render(
		<ThemeProvider>
			<span>content</span>
		</ThemeProvider>,
	);

	expect(() => unmount()).not.toThrow();
	expect(close).toHaveBeenCalledTimes(1);
	expect(consoleError).toHaveBeenCalledTimes(0);
});

describe("PreventWrongThemeFlashScript", () => {
	test("renders the forced script under the CSP nonce", () => {
		const html = renderToString(<PreventWrongThemeFlashScript nonce="n1" forceTheme="light" />);

		expect(html).toContain('<script nonce="n1">');
		expect(html).toContain('"forceTheme":"light"');
		expect(html).toContain(preventWrongThemeFlashScriptContent("light"));
	});

	test("omits nonce and forceTheme when neither is set", () => {
		const html = renderToString(<PreventWrongThemeFlashScript />);

		expect(html).toContain("<script>");
		expect(html).not.toContain("nonce");
		expect(html).not.toContain('"forceTheme"');
		expect(html).toContain(preventWrongThemeFlashScriptContent());
	});
});

describe("the inline FOUC script resolves and persists the preference", () => {
	// Why evaluate the stringified script: nothing else can see a scoping or
	// serialization regression in it. Lint, typecheck, and build all pass on a
	// script that throws at runtime.
	test("applies the cookie's theme and clears the stale class", () => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		document.documentElement.classList.add("light");
		document.documentElement.dataset.theme = "light";
		document.documentElement.dataset.appliedTheme = "light";

		runFlashScript();

		expect(appliedThemeClasses()).toEqual(["dark"]);
		expect(document.documentElement.dataset.theme).toBe("dark");
		expect(document.documentElement.dataset.appliedTheme).toBe("dark");
		expect(readThemeCookie()).toBe(`${THEME_COOKIE}=dark`);
	});

	test.each([
		{ stored: "light-high-contrast", expected: "light" },
		{ stored: "dark-high-contrast", expected: "dark" },
	])("applies $expected for a retired $stored cookie", ({ stored, expected }) => {
		// Why the opposite OS preference: it proves the stored theme wins, not "system".
		mockMatchMedia({ [PREFERS_DARK]: expected === "light" });
		document.cookie = `${THEME_COOKIE}=${stored}; path=/`;

		runFlashScript();

		expect(appliedThemeClasses()).toEqual([expected]);
		expect(document.documentElement.dataset.theme).toBe(expected);
		// The script writes no cookie; `ThemeProvider` rewrites it on mount.
		expect(readThemeCookie()).toBe(`${THEME_COOKIE}=${stored}`);
	});

	test("resolves a stored system preference against the OS dark-mode query", () => {
		mockMatchMedia({ [PREFERS_DARK]: true });
		document.cookie = `${THEME_COOKIE}=system; path=/`;

		runFlashScript();

		expect(appliedThemeClasses()).toEqual(["dark"]);
		expect(document.documentElement.dataset.theme).toBe("system");
		expect(document.documentElement.dataset.appliedTheme).toBe("dark");
	});

	test.each(["purple", "constructor"])(
		"falls back to system for the invalid cookie value %s and writes no cookie",
		(value) => {
			mockMatchMedia({ [PREFERS_DARK]: true });
			document.cookie = `${THEME_COOKIE}=${value}; path=/`;

			runFlashScript();

			expect(appliedThemeClasses()).toEqual(["dark"]);
			expect(document.documentElement.dataset.theme).toBe("system");
			expect(readThemeCookie()).toBe(`${THEME_COOKIE}=${value}`);
		},
	);

	test("resolves system when nothing is stored", () => {
		mockMatchMedia({});

		runFlashScript();

		expect(appliedThemeClasses()).toEqual(["light"]);
		expect(document.documentElement.dataset.theme).toBe("system");
		expect(readThemeCookie()).toBeUndefined();
	});
});

// Why: a page that a server-first framework never starts React on has no
// `ThemeProvider` running, so the script alone keeps `<html>` in sync.
describe("the inline FOUC script keeps <html> in sync after load", () => {
	test.each([
		[
			"a bfcache restore",
			({ windowEvents }: FlashScriptTargets) => windowEvents.dispatchEvent(new Event("pageshow")),
		],
		[
			"a return to the tab",
			({ documentEvents }: FlashScriptTargets) =>
				documentEvents.dispatchEvent(new Event("visibilitychange")),
		],
		[
			"a storage ping from another tab",
			({ windowEvents }: FlashScriptTargets) =>
				windowEvents.dispatchEvent(
					Object.assign(new Event("storage"), { key: `${THEME_COOKIE}__ping` }),
				),
		],
		[
			"a broadcast from another tab",
			() =>
				// oxlint-disable-next-line unicorn/require-post-message-target-origin -- Why: BroadcastChannel.postMessage takes no targetOrigin, unlike Window.postMessage.
				new TestBroadcastChannel(THEME_COOKIE).postMessage({ theme: "light" }),
		],
	])("re-reads the cookie on %s", (_event, fire) => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		const targets = runFlashScript();
		expect(appliedThemeClasses()).toEqual(["dark"]);

		document.cookie = `${THEME_COOKIE}=light; path=/`;
		fire(targets);

		expect(appliedThemeClasses()).toEqual(["light"]);
		expect(document.documentElement.dataset.theme).toBe("light");
	});

	const storedLightHighContrast = { theme: "light-high-contrast", timestamp: 1, stored: true };
	test.each([
		[
			"a storage ping",
			({ windowEvents }: FlashScriptTargets) =>
				windowEvents.dispatchEvent(
					Object.assign(new Event("storage"), {
						key: `${THEME_COOKIE}__ping`,
						newValue: JSON.stringify({ theme: "light-high-contrast", timestamp: 1, stored: true }),
					}),
				),
		],
		[
			"a broadcast",
			() =>
				// oxlint-disable-next-line unicorn/require-post-message-target-origin -- Why: BroadcastChannel.postMessage takes no targetOrigin, unlike Window.postMessage.
				new TestBroadcastChannel(THEME_COOKIE).postMessage(storedLightHighContrast),
		],
	])("applies the theme in %s before this tab sees the cookie", (_event, fire) => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		const targets = runFlashScript();

		// Why no cookie write: Firefox can deliver the event before this tab sees the sender's cookie.
		fire(targets);

		expect(appliedThemeClasses()).toEqual(["light"]);
		expect(document.documentElement.dataset.theme).toBe("light");
	});

	test("ignores a message older than one it already applied", () => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		runFlashScript();

		// Two tabs changed the theme, and their messages arrive in reverse order.
		const later = { theme: "light", timestamp: 2000, stored: true };
		const earlier = { theme: "dark", timestamp: 1000, stored: true };
		// oxlint-disable-next-line unicorn/require-post-message-target-origin -- Why: BroadcastChannel.postMessage takes no targetOrigin, unlike Window.postMessage.
		new TestBroadcastChannel(THEME_COOKIE).postMessage(later);
		// oxlint-disable-next-line unicorn/require-post-message-target-origin -- Why: BroadcastChannel.postMessage takes no targetOrigin, unlike Window.postMessage.
		new TestBroadcastChannel(THEME_COOKIE).postMessage(earlier);

		expect(appliedThemeClasses()).toEqual(["light"]);
	});

	test("ignores a storage event for another key", () => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		const { windowEvents } = runFlashScript();

		document.cookie = `${THEME_COOKIE}=light; path=/`;
		windowEvents.dispatchEvent(Object.assign(new Event("storage"), { key: "other" }));

		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	test("follows an OS color-scheme change for a system theme", () => {
		const media = mockMatchMedia({ [PREFERS_DARK]: false });
		runFlashScript();
		expect(appliedThemeClasses()).toEqual(["light"]);

		media.setMatches(PREFERS_DARK, true);

		expect(appliedThemeClasses()).toEqual(["dark"]);
		expect(document.documentElement.dataset.appliedTheme).toBe("dark");
	});

	// Why: the script's channel hears this tab's own `setTheme`. Where the browser
	// drops the cookie write, a sync from the cookie would undo the change.
	test("leaves the sync to a mounted ThemeProvider", async () => {
		const user = userEvent.setup();
		mockMatchMedia({});
		vi.stubGlobal("BroadcastChannel", TestBroadcastChannel);
		vi.spyOn(document, "cookie", "set").mockImplementation(() => {});
		runFlashScript();
		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);

		await user.click(screen.getByRole("button", { name: "dark" }));

		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");
		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	// Why: a bundler that keeps names, such as esbuild with `keepNames`, adds a
	// call to a module helper beside each named function or function-valued
	// `const`. The inlined script does not hold the helper, so it throws.
	test("declares no named function inside the script, so a bundler that keeps names cannot break it", () => {
		const { program } = parseSync("script.js", preventWrongThemeFlashScriptContent());
		const namedFunctions: string[] = [];
		const pushName = (node: { id?: { name: string } | null }) => {
			if (node.id != null) {
				namedFunctions.push(node.id.name);
			}
		};
		new Visitor({
			FunctionDeclaration: pushName,
			FunctionExpression: pushName,
			VariableDeclarator(node) {
				const kind = node.init?.type;
				if (kind === "ArrowFunctionExpression" || kind === "FunctionExpression") {
					namedFunctions.push(node.id.type === "Identifier" ? node.id.name : "?");
				}
			},
		}).visit(program);
		// The one name is the outer function, which the script calls at once.
		expect(namedFunctions).toHaveLength(1);
	});

	test("works where `Object.hasOwn` is missing, as in Safari before 15.4", () => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		const hasOwn = Object.getOwnPropertyDescriptor(Object, "hasOwn");
		Reflect.deleteProperty(Object, "hasOwn");
		try {
			runFlashScript();
		} finally {
			if (hasOwn != null) {
				Object.defineProperty(Object, "hasOwn", hasOwn);
			}
		}
		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	test("keeps its other listeners when the media query list has no addEventListener", () => {
		vi.spyOn(window, "matchMedia").mockImplementation(() =>
			Object.assign(new EventTarget(), { matches: false, addEventListener: undefined }),
		);
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		const { windowEvents } = runFlashScript();

		document.cookie = `${THEME_COOKIE}=light; path=/`;
		windowEvents.dispatchEvent(new Event("pageshow"));

		expect(appliedThemeClasses()).toEqual(["light"]);
	});

	test("writes nothing to <html> when the theme did not change", () => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		const { windowEvents } = runFlashScript();
		const observer = new MutationObserver(() => {});
		observer.observe(document.documentElement, { attributes: true });

		windowEvents.dispatchEvent(new Event("pageshow"));

		expect(observer.takeRecords()).toEqual([]);
		observer.disconnect();
	});

	// Why: a navigation with no React runs the incoming page's script again.
	test("a second run with no forceTheme clears the force of the first", () => {
		mockMatchMedia({ [PREFERS_DARK]: true });
		document.cookie = `${THEME_COOKIE}=light; path=/`;
		runFlashScript("dark");
		expect(appliedThemeClasses()).toEqual(["dark"]);

		runFlashScript();

		expect(appliedThemeClasses()).toEqual(["light"]);
		expect(document.documentElement.dataset.appliedTheme).toBe("light");

		document.cookie = `${THEME_COOKIE}=system; path=/`;
		runFlashScript();

		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	test("a second run leaves the forceTheme of a mounted ThemeProvider alone", () => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		runFlashScript();
		render(
			<ThemeProvider forceTheme="light">
				<span>content</span>
			</ThemeProvider>,
		);
		expect(appliedThemeClasses()).toEqual(["light"]);

		runFlashScript();

		expect(appliedThemeClasses()).toEqual(["light"]);
	});

	test("removes a stale opposite class even when the data attributes match", () => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		document.documentElement.classList.add("light", "dark");
		document.documentElement.dataset.theme = "dark";
		document.documentElement.dataset.appliedTheme = "dark";

		runFlashScript();

		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	test("installs its listeners on a first run while a ThemeProvider is mounted", () => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=light; path=/`;
		const { unmount } = render(
			<ThemeProvider>
				<span>content</span>
			</ThemeProvider>,
		);
		const { windowEvents } = runFlashScript();
		unmount();

		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		windowEvents.dispatchEvent(new Event("pageshow"));

		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	// Why: Chromium evicts a page in the back/forward cache when its open channel gets a message.
	test("closes its channel on pagehide and opens it again on pageshow", () => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		const { windowEvents } = runFlashScript();
		const otherTab = new TestBroadcastChannel(THEME_COOKIE);

		windowEvents.dispatchEvent(new Event("pagehide"));
		document.cookie = `${THEME_COOKIE}=light; path=/`;
		// oxlint-disable-next-line unicorn/require-post-message-target-origin -- Why: BroadcastChannel.postMessage takes no targetOrigin, unlike Window.postMessage.
		otherTab.postMessage({ theme: "light" });
		expect(appliedThemeClasses()).toEqual(["dark"]);

		windowEvents.dispatchEvent(new Event("pageshow"));
		expect(appliedThemeClasses()).toEqual(["light"]);
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		// oxlint-disable-next-line unicorn/require-post-message-target-origin -- Why: BroadcastChannel.postMessage takes no targetOrigin, unlike Window.postMessage.
		otherTab.postMessage({ theme: "dark" });
		expect(appliedThemeClasses()).toEqual(["dark"]);
	});

	// Why: a client navigation can render `ThemeProvider` with another
	// `forceTheme` than the one the script got at load.
	test("applies the forced theme that ThemeProvider applied last, not its own", () => {
		mockMatchMedia({});
		document.cookie = `${THEME_COOKIE}=dark; path=/`;
		const { windowEvents } = runFlashScript("light");
		expect(appliedThemeClasses()).toEqual(["light"]);

		render(
			<ThemeProvider>
				<span>content</span>
			</ThemeProvider>,
		);
		cleanup();
		windowEvents.dispatchEvent(new Event("pageshow"));

		expect(appliedThemeClasses()).toEqual(["dark"]);
	});
});

describe("forceTheme pins what lands on <html>", () => {
	// The dark stylesheet is live on every page, light pages included. Which block wins is then decided
	// by the class and `data-applied-theme` on `<html>`, and these three writers
	// are what put them there. If any of them resolves the stored preference
	// instead of the forced theme, a user whose cookie says dark gets
	// `<html class="dark">` with the dark sheet applied, and a `forceTheme="light"`
	// page paints dark.
	//
	// `data-theme` is deliberately NOT one of the deciders, even though every theme
	// block lists it: it holds the preference, which a forced page leaves
	// disagreeing, so each of those selectors carries `:not([data-applied-theme])`.
	// force-theme.browser.test.ts proves the computed result; these tests only pin
	// the attributes, which is why they cannot see a cascade regression.

	test("the inline FOUC script applies the forced theme over a conflicting cookie", () => {
		mockMatchMedia({ [PREFERS_DARK]: true });
		document.cookie = `${THEME_COOKIE}=dark; path=/`;

		// evaluate the real stringified script: nothing else can see a scoping or
		// serialization regression in it, and lint/typecheck/build all pass on a
		// script that throws at runtime
		runFlashScript("light");

		const html = document.documentElement;
		expect(html.classList.contains("light")).toBe(true);
		expect(html.classList.contains("dark")).toBe(false);
		expect(html.dataset.appliedTheme).toBe("light");
		// the stored preference survives, so a theme switcher and other pages still work
		expect(html.dataset.theme).toBe("dark");
	});

	test("the inline FOUC script still resolves the cookie when nothing is forced", () => {
		mockMatchMedia({ [PREFERS_DARK]: true });
		document.cookie = `${THEME_COOKIE}=dark; path=/`;

		runFlashScript();

		expect(document.documentElement.classList.contains("dark")).toBe(true);
		expect(document.documentElement.dataset.appliedTheme).toBe("dark");
	});

	test("ThemeProvider applies the forced theme, not the stored preference", () => {
		mockMatchMedia({ [PREFERS_DARK]: true });
		document.cookie = `${THEME_COOKIE}=dark; path=/`;

		render(
			<ThemeProvider forceTheme="light">
				<span>content</span>
			</ThemeProvider>,
		);

		const html = document.documentElement;
		expect(html.classList.contains("light")).toBe(true);
		expect(html.classList.contains("dark")).toBe(false);
		expect(html.dataset.appliedTheme).toBe("light");
	});

	test("ThemeProvider applies the stored preference when nothing is forced", () => {
		mockMatchMedia({ [PREFERS_DARK]: true });
		document.cookie = `${THEME_COOKIE}=dark; path=/`;

		render(
			<ThemeProvider>
				<span>content</span>
			</ThemeProvider>,
		);

		expect(document.documentElement.classList.contains("dark")).toBe(true);
		expect(document.documentElement.dataset.appliedTheme).toBe("dark");
	});

	test("useAppliedTheme returns the forced theme, and useTheme keeps the preference", () => {
		mockMatchMedia({ [PREFERS_DARK]: true });
		document.cookie = `${THEME_COOKIE}=dark; path=/`;

		render(
			<ThemeProvider forceTheme="light">
				<ThemeProbe />
			</ThemeProvider>,
		);

		expect(screen.getByText("theme=dark applied=light")).toBeInTheDocument();
	});

	test("getInitialHtmlThemeProps forces the applied theme and keeps the preference", () => {
		mockMatchMedia({ [PREFERS_DARK]: true });
		document.cookie = `${THEME_COOKIE}=dark; path=/`;

		const props = getInitialHtmlThemeProps({ className: "app", forceTheme: "light" });

		expect(props["data-applied-theme"]).toBe("light");
		expect(props["data-theme"]).toBe("dark");
		expect(props.className).toBe("app light");
	});

	test("getInitialHtmlThemeProps resolves the cookie when nothing is forced", () => {
		mockMatchMedia({ [PREFERS_DARK]: true });
		document.cookie = `${THEME_COOKIE}=dark; path=/`;

		const props = getInitialHtmlThemeProps({ className: "app" });

		expect(props["data-applied-theme"]).toBe("dark");
		expect(props.className).toBe("app dark");
	});
});

describe("a sandboxed frame that blocks cookies", () => {
	// Why a getter that throws: a sandboxed iframe with no `allow-same-origin`
	// throws a `SecurityError` when code reads `document.cookie`.
	function blockCookies() {
		vi.spyOn(document, "cookie", "get").mockImplementation(() => {
			throw new DOMException("The document is sandboxed.", "SecurityError");
		});
	}

	test("ThemeProvider renders the default theme with no ssrCookie", () => {
		mockMatchMedia({});
		blockCookies();

		render(
			<ThemeProvider>
				<ThemeControls />
			</ThemeProvider>,
		);

		expect(screen.getByTestId("current-theme")).toHaveTextContent("system");
	});

	test("getInitialHtmlThemeProps resolves the default theme with no ssrCookie", () => {
		mockMatchMedia({});
		blockCookies();

		const props = getInitialHtmlThemeProps();

		expect(props["data-theme"]).toBe("system");
	});

	// Why: the server rendered the `ssrCookie` theme, and the script must not
	// repaint it with the OS theme before the provider restores it.
	test("the flash script keeps the theme the server rendered", () => {
		mockMatchMedia({});
		document.documentElement.dataset.theme = "dark";
		blockCookies();

		runFlashScript();

		expect(document.documentElement).toHaveClass("dark");
		expect(document.documentElement.dataset.appliedTheme).toBe("dark");
	});

	test("the flash script reads a malformed readable cookie as system", () => {
		mockMatchMedia({});
		document.documentElement.dataset.theme = "dark";
		document.cookie = `${THEME_COOKIE}=%E0%A4%A; path=/`;

		runFlashScript();

		expect(document.documentElement.dataset.theme).toBe("system");
		expect(document.documentElement).toHaveClass("light");
	});

	test("the flash script ignores a server theme that is not a theme", () => {
		mockMatchMedia({});
		document.documentElement.dataset.theme = "toString";
		blockCookies();

		runFlashScript();

		expect(document.documentElement.dataset.theme).toBe("system");
		expect(document.documentElement).toHaveClass("light");
	});

	test("getInitialHtmlThemeProps resolves the theme from ssrCookie", () => {
		mockMatchMedia({});
		blockCookies();

		const props = getInitialHtmlThemeProps({ ssrCookie: `${THEME_COOKIE}=dark` });

		expect(props["data-theme"]).toBe("dark");
	});

	// Why: the server can read the cookie that the frame cannot, so the client must
	// seed from `ssrCookie` to match the server HTML.
	test("ThemeProvider hydrates without a mismatch and keeps the ssrCookie theme", () => {
		mockMatchMedia({});
		const app = (
			<ThemeProvider ssrCookie={`${THEME_COOKIE}=dark`}>
				<ThemeProbe />
			</ThemeProvider>
		);
		const container = document.createElement("div");
		container.innerHTML = renderOnServer(app);
		document.body.append(container);
		blockCookies();
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
		const onRecoverableError = vi.fn<(error: unknown) => void>();

		let root: Root | undefined;
		act(() => {
			root = hydrateRoot(container, app, { onRecoverableError });
		});

		expect(onRecoverableError).toHaveBeenCalledTimes(0);
		expect(consoleError).toHaveBeenCalledTimes(0);
		expect(container.textContent).toBe("theme=dark applied=dark");

		act(() => {
			root?.unmount();
		});
		container.remove();
	});
});

describe("getInitialHtmlThemeProps resolves a system preference", () => {
	test("against the OS media queries on the client", () => {
		mockMatchMedia({ [PREFERS_DARK]: true });
		document.cookie = `${THEME_COOKIE}=system; path=/`;

		const props = getInitialHtmlThemeProps();

		expect(props).toEqual({
			className: "dark",
			"data-applied-theme": "dark",
			"data-theme": "system",
		});
	});

	test("from ssrCookie, never document.cookie, during server rendering", () => {
		// Why a different client cookie: it proves the server render reads only `ssrCookie`.
		document.cookie = `${THEME_COOKIE}=light; path=/`;
		const ssrProps = htmlThemePropsOnServer({
			className: "app",
			ssrCookie: `${THEME_COOKIE}=dark`,
		});

		expect(ssrProps).toEqual({
			className: "app dark",
			"data-applied-theme": "dark",
			"data-theme": "dark",
		});
	});

	test("as light during server rendering", () => {
		// Why light: media queries are unknowable on the server, and the inline
		// script corrects the class before paint. Resolving dark here would
		// hydrate-mismatch every system user.
		mockMatchMedia({ [PREFERS_DARK]: true });
		const ssrProps = htmlThemePropsOnServer({ ssrCookie: `${THEME_COOKIE}=system` });

		expect(ssrProps).toEqual({
			className: "light",
			"data-applied-theme": "light",
			"data-theme": "system",
		});
	});
});
