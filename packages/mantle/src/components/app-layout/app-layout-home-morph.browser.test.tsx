"use client";

import { render } from "@testing-library/react";
// oxlint-disable-next-line no-restricted-imports -- Why: the browser tests run on a React that ships `ViewTransition`.
import { type ReactNode, startTransition, useState, ViewTransition } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { commands, page } from "vitest/browser";
import mantleCss from "../../mantle.css?raw";
import * as Sidebar from "../sidebar/sidebar-parts.js";
import { TooltipProvider } from "../tooltip/index.js";
import * as AppLayout from "./app-layout-parts.js";

/**
 * The morph that `AppLayout.SidePanelRoot`'s `homeActive` turns on, in a real
 * view transition. The test reads the view transition names on the old and new
 * snapshots, so it fails when the two sides of the morph stop pairing: the card
 * then fades alone and the page shows through it.
 */
function morphCss(): string {
	const start = mantleCss.indexOf("/*\n * The morph between `AppLayout.Content`");
	const end = mantleCss.indexOf("/*\n * The new snapshot is live");
	if (start === -1 || end === -1) {
		throw new Error("mantle.css holds no app-layout-card morph block.");
	}
	return mantleCss.slice(start, end);
}

type Route = "home" | "endpoints" | "domains" | "sign-in";

/** One crossing: the names on each side and the pseudo-elements that animate. */
type Crossing = { before: Array<string>; after: Array<string>; animated: Array<string> };

/** The view transition names on the page now, without the close controls'. */
function names(): Array<string> {
	return [...document.querySelectorAll<HTMLElement>("body *")]
		.map((element) => getComputedStyle(element).viewTransitionName)
		.filter((name) => name !== "none" && !name.includes("-close-"));
}

/** The morph's own name, the one `AppLayout.Content` and `AppLayout.SidePanel` share. */
const cardName = /^mantle-side-panel-\w+$/;

const cleanups: Array<() => void> = [];

afterEach(() => {
	for (const cleanup of cleanups.splice(0)) {
		cleanup();
	}
});

/**
 * Why inline sizes: this file loads no Tailwind, and React names no boundary
 * whose box is empty.
 *
 * Renders a shell whose routes an app would map to `homeActive`: the assistant
 * page is the home, `sign-in` sits outside the shell, and the rest are product
 * pages. Returns a function that navigates in a transition, as a router does,
 * and resolves with what the view transition captured.
 */
function renderApp({
	route,
	open,
	panelHeader,
	signInTransition = false,
	keyByRoute = false,
	serverRendered = false,
}: {
	route: Route;
	open: boolean;
	panelHeader?: ReactNode;
	signInTransition?: boolean;
	keyByRoute?: boolean;
	serverRendered?: boolean;
}) {
	const style = document.createElement("style");
	style.textContent = morphCss();
	document.head.append(style);

	let navigate: (to: Route) => void = () => {};
	function App() {
		const [current, setCurrent] = useState(route);
		navigate = setCurrent;
		if (current === "sign-in") {
			const signIn = <main data-route={current}>Sign in</main>;
			return signInTransition ? <ViewTransition>{signIn}</ViewTransition> : signIn;
		}
		return (
			<AppLayout.SidePanelRoot defaultOpen={open} homeActive={current === "home"}>
				<TooltipProvider>
					<AppLayout.Workspace style={{ display: "flex", height: 400 }}>
						<AppLayout.Content key={keyByRoute ? current : undefined} style={{ flex: 1 }}>
							<p data-route={current}>{current}</p>
						</AppLayout.Content>
						<AppLayout.SidePanel
							key={keyByRoute ? current : undefined}
							aria-label="Assistant"
							style={{ width: 300 }}
						>
							{panelHeader}
							<p>Conversation</p>
						</AppLayout.SidePanel>
					</AppLayout.Workspace>
				</TooltipProvider>
			</AppLayout.SidePanelRoot>
		);
	}
	if (serverRendered) {
		const container = document.createElement("div");
		container.innerHTML = renderToString(<App />);
		document.body.append(container);
		render(<App />, { container, hydrate: true });
	} else {
		render(<App />);
	}

	const original = document.startViewTransition.bind(document);
	let resolveCrossing: (crossing: Crossing) => void = () => {};
	let transition: ViewTransition | null = null;
	// Why the wrap: React starts the transition, and only its update callback
	// sees the new names before React clears them.
	document.startViewTransition = ((
		arg: ViewTransitionUpdateCallback | StartViewTransitionOptions,
	) => {
		const before = names();
		let after: Array<string> = [];
		const update = typeof arg === "function" ? arg : arg?.update;
		const wrapped = async () => {
			await update?.();
			after = names();
		};
		const started = original(typeof arg === "function" ? wrapped : { ...arg, update: wrapped });
		transition = started;
		void (async () => {
			try {
				await started.ready;
			} catch {
				resolveCrossing({ before, after, animated: [] });
				return;
			}
			const animations = document.getAnimations();
			for (const animation of animations) {
				animation.pause();
			}
			const animated = animations.map(
				(animation) => (animation.effect as KeyframeEffect | null)?.pseudoElement ?? "",
			);
			resolveCrossing({ before, after, animated });
		})();
		return started;
	}) as typeof document.startViewTransition;

	cleanups.push(() => {
		transition?.skipTransition();
		document.startViewTransition = original;
		style.remove();
	});

	// Why no `act()`: React pairs no boundaries in a transition that `act()`
	// flushes. Why wait for the route: React commits it inside the view
	// transition, so once it shows, a transition has started or never will.
	// Why the fallback: React starts no view transition when no boundary
	// changes, and that crossing captures nothing.
	return async (to: Route): Promise<Crossing> => {
		transition = null;
		const crossing = new Promise<Crossing>((resolve) => {
			resolveCrossing = resolve;
		});
		startTransition(() => navigate(to));
		await vi.waitFor(() => {
			if (document.querySelector(`[data-route="${to}"]`) == null) {
				throw new Error(`The app has not committed ${to}.`);
			}
		});
		if (transition == null) {
			return { before: [], after: [], animated: [] };
		}
		return crossing;
	};
}

/** Each root crossfade snapshot and its clock, such as `old 0+250ms ease`. */
function rootClocks(): Array<string> {
	return document
		.getAnimations()
		.map((animation) => animation.effect)
		.filter((effect) => effect instanceof KeyframeEffect)
		.flatMap((effect) => {
			const pseudo = /^::view-transition-(old|new)\(root\)$/.exec(effect.pseudoElement ?? "")?.[1];
			const { delay, duration } = effect.getTiming();
			const clock = `${String(delay)}+${String(duration)}ms ${effect.getKeyframes()[0]?.easing}`;
			return pseudo == null ? [] : [`${pseudo} ${clock}`];
		})
		.toSorted();
}

/** The card's clock in `mantle.css`: 200ms on ease-out-strong, with no delay. */
const morphClock = "0+200ms cubic-bezier(0.23, 1, 0.32, 1)";

/** Whether a pseudo-element of the morph's own group runs an animation. */
function animatesCard(animated: Array<string>, pseudo: "group" | "old" | "new"): boolean {
	return animated.some((name) =>
		new RegExp(`^::view-transition-${pseudo}\\(mantle-side-panel-\\w+\\)$`).test(name),
	);
}

// Why Chromium only: it is the engine that runs `<ViewTransition>` in every
// version mantle tests.
describe.runIf(navigator.userAgent.includes("Chrome"))("AppLayout home morph", () => {
	// Why the viewport: below the panel's breakpoint it is a sheet, which does not morph.
	beforeEach(async () => {
		await page.viewport(1280, 800);
	});

	afterEach(async () => {
		await commands.emulateMedia({ reducedMotion: "no-preference" });
	});

	test("the assistant page morphs into the open side panel", async () => {
		const navigateTo = renderApp({ route: "home", open: true });
		const { before, after, animated } = await navigateTo("endpoints");

		expect(before.filter((name) => cardName.test(name))).toHaveLength(1);
		expect(after.filter((name) => cardName.test(name))).toEqual(
			before.filter((name) => cardName.test(name)),
		);
		expect(animatesCard(animated, "group")).toBe(true);
	});

	test("the open side panel morphs into the assistant page", async () => {
		const navigateTo = renderApp({ route: "endpoints", open: true });
		const { before, after, animated } = await navigateTo("home");

		expect(before.filter((name) => cardName.test(name))).toHaveLength(1);
		expect(after.filter((name) => cardName.test(name))).toEqual(
			before.filter((name) => cardName.test(name)),
		);
		expect(animatesCard(animated, "group")).toBe(true);
	});

	test("the assistant page fades alone when the side panel is closed", async () => {
		const navigateTo = renderApp({ route: "home", open: false });
		const { before, after, animated } = await navigateTo("endpoints");

		expect(before.some((name) => cardName.test(name))).toBe(true);
		expect(after.some((name) => cardName.test(name))).toBe(false);
		expect(animatesCard(animated, "old")).toBe(true);
	});

	test("the assistant page fades in alone when the side panel is closed", async () => {
		const navigateTo = renderApp({ route: "endpoints", open: false });
		const { before, after, animated } = await navigateTo("home");

		expect(before.some((name) => cardName.test(name))).toBe(false);
		expect(after.some((name) => cardName.test(name))).toBe(true);
		expect(animatesCard(animated, "new")).toBe(true);
	});

	// Why: the browser skips a view transition whose snapshots repeat a name.
	test("two close controls and a shared part named close keep the morph", async () => {
		const navigateTo = renderApp({
			route: "endpoints",
			open: true,
			panelHeader: (
				<>
					<AppLayout.SharedPart name="close">
						<p>Assistant</p>
					</AppLayout.SharedPart>
					<AppLayout.SidePanelTrigger />
					<AppLayout.SidePanelTrigger />
				</>
			),
		});
		const { animated } = await navigateTo("home");

		expect(animatesCard(animated, "group")).toBe(true);
	});

	test("two sidebars on a page do not stop a view transition", async () => {
		const style = document.createElement("style");
		style.textContent = morphCss();
		document.head.append(style);
		cleanups.push(() => style.remove());
		render(
			<>
				<Sidebar.Root>
					<Sidebar.Nav aria-label="Main">main</Sidebar.Nav>
				</Sidebar.Root>
				<Sidebar.Root keyboardShortcut={false}>
					<Sidebar.Nav aria-label="Settings">settings</Sidebar.Nav>
				</Sidebar.Root>
			</>,
		);

		await expect(document.startViewTransition(() => {}).ready).resolves.toBeUndefined();
	});

	// Why both crossings: the paired morph and the lone fade run different boundary
	// events. Why a poll: React runs the events in a task after `ready`.
	test.each([
		{ route: "home", open: true, to: "endpoints" },
		{ route: "endpoints", open: false, to: "home" },
	] as const)(
		"the root crossfade runs on the morph's clock from $route to $to",
		async (crossing) => {
			const navigateTo = renderApp(crossing);
			await navigateTo(crossing.to);

			await expect.poll(rootClocks).toEqual([`old ${morphClock}`]);
		},
	);

	// Why it ends on the home: a clock keyed to the home page fails here too.
	test("an app's own view transition after a morph keeps the browser's root crossfade", async () => {
		const navigateTo = renderApp({ route: "endpoints", open: true });
		await navigateTo("home");
		await expect.poll(rootClocks).toEqual([`old ${morphClock}`]);

		await document.startViewTransition(() => {}).ready;

		// Why each twice: the browser fades each snapshot and sets its blend mode.
		expect(rootClocks()).toEqual([
			"new 0+250ms ease",
			"new 0+250ms ease",
			"old 0+250ms ease",
			"old 0+250ms ease",
		]);
	});

	// Why both ways: the page is the old home on one and the new home on the other.
	// Why a floating panel: it rests on the large shadow, so each end differs.
	test.each([
		{ route: "home", to: "endpoints", floats: false, from: "small", lands: "small" },
		{ route: "endpoints", to: "home", floats: false, from: "small", lands: "small" },
		{ route: "home", to: "endpoints", floats: true, from: "small", lands: "large" },
		{ route: "endpoints", to: "home", floats: true, from: "large", lands: "small" },
	] as const)(
		"the card lifts from its $from shadow and lands on its $lands one from $route to $to (floats: $floats)",
		async ({ route, to, floats, from, lands }) => {
			const style = document.createElement("style");
			// Why the class rule: this file loads no Tailwind, and the page card takes the
			// card's class from a utility, so the morph to the page needs it here.
			// Why `absolute`: mantle reads a floating panel from its position.
			style.textContent = `
				:root { --shadow-sm: 0 1px 2px rgb(255 0 0); --shadow-lg: 0 10px 15px rgb(0 0 255); }
				[data-slot~="app-layout-content"] { view-transition-class: app-layout-card; }
				${floats ? '[data-slot~="app-layout-side-panel"] { position: absolute; inset-block: 0; right: 0; }' : ""}
			`;
			document.head.append(style);
			cleanups.push(() => style.remove());
			// Why server-rendered: a server id has a capital (`_R_`), and Chromium
			// lowercases the name that `liftCard` animates.
			const navigateTo = renderApp({ route, open: true, serverRendered: true });
			await navigateTo(to);

			/** The card frame's animations. */
			function cardAnimations(): Animation[] {
				return document.documentElement
					.getAnimations({ subtree: true })
					.filter((candidate) =>
						/^::view-transition-group\(mantle-side-panel-_-?r_\w+\)$/i.test(
							(candidate.effect as KeyframeEffect | null)?.pseudoElement ?? "",
						),
					);
			}

			/** The card frame's shadow at `ms` into the morph. */
			function cardShadowAt(ms: number): string {
				const root = document.documentElement;
				const animations = cardAnimations();
				const pseudoElement = (animations[0]?.effect as KeyframeEffect | undefined)?.pseudoElement;
				if (pseudoElement == null) {
					throw new Error("The morph runs no card animation.");
				}
				for (const animation of animations) {
					animation.currentTime = ms;
				}
				return getComputedStyle(root, pseudoElement).boxShadow;
			}

			const shadows = {
				small: "rgb(255, 0, 0) 0px 1px 2px 0px",
				large: "rgb(0, 0, 255) 0px 10px 15px 0px",
			};
			// Why a poll: React runs the boundary events in a task after `ready`.
			// Why the play state: a paused lift matches each sample below but never
			// plays. Why the second animation: a script animation follows the CSS one.
			await expect.poll(() => cardAnimations().length).toBe(2);
			expect(cardAnimations()[1]?.playState).not.toBe("paused");
			// Why all the samples: the browser's own shadow is large at each point, so
			// one sample can match before mantle lifts the card.
			// Why a sample inside each half: a cut at an end matches all three ends.
			// Why one poll for all: the morph ends once a sample seeks it to 200ms.
			let rising = "";
			let falling = "";
			await expect
				.poll(() => {
					[rising, falling] = [cardShadowAt(25), cardShadowAt(125)];
					return [cardShadowAt(0), cardShadowAt(50), cardShadowAt(200)];
				})
				.toEqual([shadows[from], shadows.large, shadows[lands]]);
			// Why only a small end: the half to a large end holds the large shadow.
			const fades = [
				[rising, from],
				[falling, lands],
			].filter(([, end]) => end === "small");
			for (const [sample] of fades) {
				expect([shadows.small, shadows.large]).not.toContain(sample);
			}
		},
	);

	test("a navigation between two product pages does not morph", async () => {
		const navigateTo = renderApp({ route: "endpoints", open: true });
		const { animated } = await navigateTo("domains");

		expect(animated.filter((name) => name.includes("mantle-side-panel"))).toEqual([]);
	});

	test("a navigation out of the shell does not morph", async () => {
		const navigateTo = renderApp({ route: "endpoints", open: true });
		const { before, after } = await navigateTo("sign-in");

		expect(before.some((name) => cardName.test(name))).toBe(false);
		expect(after).toEqual([]);
	});

	// Why the sign-in boundary: an app's own route transition runs this view
	// transition. Why two frames: React runs the boundary events in a task after `ready`.
	test.each([
		{ route: "endpoints", to: "sign-in" },
		{ route: "home", to: "sign-in" },
		{ route: "sign-in", to: "endpoints" },
		{ route: "sign-in", to: "home" },
	] as const)(
		"a navigation from $route to $to keeps the browser's root crossfade",
		async (crossing) => {
			const navigateTo = renderApp({ ...crossing, open: true, signInTransition: true });
			const { animated } = await navigateTo(crossing.to);
			await new Promise((resolve) => {
				requestAnimationFrame(() => requestAnimationFrame(resolve));
			});

			expect(animated).toContain("::view-transition-old(root)");
			expect(rootClocks()).toEqual(["old 0+250ms ease"]);
		},
	);

	// Why keyed parts: a router that keys each route remounts the card and the
	// panel, and only a flip of `homeActive` is a home crossing.
	test("a route that remounts the card still retimes a home crossing", async () => {
		const navigateTo = renderApp({ route: "home", open: true, keyByRoute: true });
		await navigateTo("endpoints");

		await expect.poll(rootClocks).toEqual([`old ${morphClock}`]);
	});

	test("a route that remounts the card and the panel keeps the browser's root crossfade between two product pages", async () => {
		const navigateTo = renderApp({ route: "endpoints", open: true, keyByRoute: true });
		const { animated } = await navigateTo("domains");
		await new Promise((resolve) => {
			requestAnimationFrame(() => requestAnimationFrame(resolve));
		});

		expect(animated).toContain("::view-transition-old(root)");
		expect(rootClocks()).toEqual(["old 0+250ms ease"]);
	});

	test("reduced motion cuts the morph", async () => {
		await commands.emulateMedia({ reducedMotion: "reduce" });
		const navigateTo = renderApp({ route: "home", open: true });
		const { after, animated } = await navigateTo("endpoints");

		expect(after.some((name) => cardName.test(name))).toBe(true);
		expect(animated.filter((name) => name.includes("mantle-side-panel"))).toEqual([]);
		expect(animated).not.toContain("::view-transition-old(root)");
		expect(animated).not.toContain("::view-transition-new(root)");
	});
});
