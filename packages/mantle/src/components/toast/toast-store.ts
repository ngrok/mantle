import type { Context, ReactNode } from "react";

/** A toast that `makeToast` created, as the stack renders it. */
type ToastRecord = {
	id: string | number;
	children: ReactNode;
	/** The toast's own `duration_ms` after `resolveToastDuration`, or `undefined` for the `Toaster`'s. */
	duration: number | undefined;
	/** `true` from the dismiss until the exit ends and the toast leaves the store. */
	closing: boolean;
	/** Changes on each `makeToast` call for the toast, so its timer starts over. */
	version: number;
};

type ToastStore = {
	/** The toasts, newest first. A change replaces the array, so a snapshot compares by identity. */
	toasts: readonly ToastRecord[];
	listeners: Set<() => void>;
	/** The last generated toast ID. */
	count: number;
	/** The number of `makeToast` calls, which gives each record its `version`. */
	updates: number;
	/** The ID of the toast that renders a part, which `Toast.Action` dismisses. */
	idContext: Context<string | number>;
};

/**
 * The key of the toast store on `globalThis`. Every copy of this module (a
 * second install, a hot reload) shares one store and one ID context, so a
 * toast from one copy shows in the `Toaster` of another, and its
 * `Toast.Action` still dismisses it.
 */
const TOAST_STORE_KEY = Symbol.for("@ngrok/mantle/toast-store");
// Why the assertion: `globalThis` has no type for a symbol key.
const storeHost = globalThis as typeof globalThis & { [TOAST_STORE_KEY]?: ToastStore };

/**
 * Returns the shared store, and creates it with an ID context from
 * `createIdContext` when no copy of mantle has made one yet. Only the
 * `"use client"` toast module calls it, when it loads, because React's server
 * build has no `createContext`. Why not create the store here: an older copy
 * reads `idContext` from the store when it loads, and a bundle that imports
 * only `dismissToast` can leave the toast module out.
 */
function ensureToastStore(createIdContext: () => Context<string | number>): ToastStore {
	return (storeHost[TOAST_STORE_KEY] ??= {
		toasts: [],
		listeners: new Set(),
		count: 0,
		updates: 0,
		idContext: createIdContext(),
	});
}

/**
 * The shared store. `ensureToastStore` creates it before the toast module can
 * make, list, or subscribe to a toast. Only `dismissToast` runs without it.
 */
function toastStore(): ToastStore {
	const store = storeHost[TOAST_STORE_KEY];
	if (store == null) {
		throw new Error("The toast store does not exist until the toast module loads.");
	}
	return store;
}

/**
 * The time in milliseconds that a dismissed toast stays mounted for its exit.
 * The 150ms exit fade ends inside it.
 */
const TOAST_EXIT_MS = 200;

function setToasts(store: ToastStore, toasts: readonly ToastRecord[]) {
	store.toasts = toasts;
	for (const listener of store.listeners) {
		listener();
	}
}

/** Subscribes to the toast store. Returns the function that removes the subscription. */
function subscribeToToasts(onChange: () => void): () => void {
	const store = toastStore();
	store.listeners.add(onChange);
	return () => {
		store.listeners.delete(onChange);
	};
}

/** The toasts, newest first. */
function getToasts(): readonly ToastRecord[] {
	return toastStore().toasts;
}

/** Returns the next generated toast ID: `-1`, then `-2`, and so on, page-wide. */
function nextGeneratedToastId(): number {
	const store = toastStore();
	store.count -= 1;
	return store.count;
}

/**
 * Adds a toast in front of the stack. A toast with the same ID changes in
 * place: it keeps its spot and its timer, and a closing one opens again.
 */
function upsertToast(record: Omit<ToastRecord, "closing" | "version">) {
	const store = toastStore();
	store.updates += 1;
	const open = { ...record, closing: false, version: store.updates };
	const exists = store.toasts.some((toast) => toast.id === record.id);
	setToasts(
		store,
		exists
			? store.toasts.map((toast) => (toast.id === record.id ? open : toast))
			: [open, ...store.toasts],
	);
}

/**
 * Dismisses one toast, or every toast when `id` is omitted. One toast plays
 * its exit, then leaves the store. Every toast leaves at once, with no exit,
 * so a test or a sign-out starts from an empty stack.
 *
 * @see https://mantle.ngrok.com/components/feedback/toast#dismisstoast
 *
 * @example
 * ```tsx
 * const id = makeToast(<UploadToast />, { duration_ms: Number.POSITIVE_INFINITY });
 * await upload(file);
 * dismissToast(id);
 *
 * // In a test setup file, after each test:
 * dismissToast();
 * ```
 */
function dismissToast(id?: string | number) {
	const store = storeHost[TOAST_STORE_KEY];
	// Why return: with no store, no copy of mantle has a toast to dismiss.
	if (store == null) {
		return;
	}
	if (id == null) {
		setToasts(store, []);
		return;
	}
	const target = store.toasts.find((toast) => toast.id === id && !toast.closing);
	if (target == null) {
		return;
	}
	const closing = { ...target, closing: true };
	setToasts(
		store,
		store.toasts.map((toast) => (toast === target ? closing : toast)),
	);
	setTimeout(() => {
		// Why the identity check: a `makeToast` with the same ID during the exit opens the toast again.
		if (store.toasts.includes(closing)) {
			setToasts(
				store,
				store.toasts.filter((toast) => toast !== closing),
			);
		}
	}, TOAST_EXIT_MS);
}

export {
	//,
	dismissToast,
	ensureToastStore,
	getToasts,
	nextGeneratedToastId,
	subscribeToToasts,
	upsertToast,
};

export type {
	//,
	ToastRecord,
};
