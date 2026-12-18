"use client";

import { useCallback, useMemo, useRef, useState } from "react";

type UseUndoRedoReturn<T> = {
	/** Whether there are actions to undo. */
	canUndo: boolean;
	/** Whether there are actions to redo. */
	canRedo: boolean;
	/** Push a snapshot onto the undo stack. Clears the redo stack. */
	push: (snapshot: T) => void;
	/** Pop the last snapshot from the undo stack and push `current` onto the redo stack. Returns `undefined` if empty. */
	undo: (current: T) => T | undefined;
	/** Pop the last snapshot from the redo stack and push `current` onto the undo stack. Returns `undefined` if empty. */
	redo: (current: T) => T | undefined;
};

/**
 * The two stack lengths, mirrored into state after every mutation so render
 * derives `canUndo` and `canRedo` without reading a ref.
 */
type StackLengths = {
	/** Number of snapshots on the undo stack. */
	undo: number;
	/** Number of snapshots on the redo stack. */
	redo: number;
};

/**
 * Generic undo/redo hook that maintains two history stacks (undo and redo).
 *
 * The hook does not own your application state; instead it helps you
 * snapshot it. Call `push(snapshot)` *before* mutating state to capture
 * the current value, then call `undo(current)` or `redo(current)` to swap
 * `current` with the previous/next snapshot. Both `undo` and `redo` return
 * the snapshot to apply, or `undefined` if their stack is empty. Pushing a
 * new snapshot clears the redo stack, matching standard editor semantics.
 *
 * `push`, `undo`, and `redo` operate on the live history, so calling them
 * multiple times within a single event handler works as expected: each
 * call sees the result of the previous one.
 *
 * @typeParam T - The type of the value being snapshotted (e.g. a list of
 *   items, a serialized form value, etc.). Constrained to non-nullish
 *   values: `undefined` is reserved as the "stack is empty" sentinel and
 *   cannot itself be stored as a snapshot, and `null` snapshots would
 *   defeat the truthiness checks used at typical call sites.
 *
 * @example
 * const [items, setItems] = useState<string[]>([]);
 * const { push, undo, canUndo } = useUndoRedo<string[]>();
 *
 * function removeItem(item: string) {
 *   push(items); // snapshot before mutation
 *   setItems((prev) => prev.filter((entry) => entry !== item));
 * }
 *
 * function handleUndo() {
 *   const previous = undo(items);
 *   if (previous) setItems(previous);
 * }
 */
function useUndoRedo<T extends {}>(): UseUndoRedoReturn<T> {
	/**
	 * Why refs instead of reducer state: `undo`/`redo` must both mutate the
	 * history *and* return the popped snapshot. With reducer state, the
	 * callbacks close over the stacks from the last committed render, so two
	 * calls within the same event handler would both pop (and return) the
	 * same snapshot. Refs are always current. Each callback then writes both
	 * stack lengths into `lengths`, so `canUndo` and `canRedo` derive from
	 * state and render never reads a ref.
	 */
	const undoStackRef = useRef<T[]>([]);
	const redoStackRef = useRef<T[]>([]);
	const [lengths, setLengths] = useState<StackLengths>({ undo: 0, redo: 0 });

	const push = useCallback((snapshot: T) => {
		undoStackRef.current.push(snapshot);
		redoStackRef.current = [];
		setLengths({ undo: undoStackRef.current.length, redo: 0 });
	}, []);

	const undo = useCallback((current: T): T | undefined => {
		const previous = undoStackRef.current[undoStackRef.current.length - 1];
		if (previous === undefined) {
			return undefined;
		}
		undoStackRef.current.pop();
		redoStackRef.current.push(current);
		setLengths({ undo: undoStackRef.current.length, redo: redoStackRef.current.length });
		return previous;
	}, []);

	const redo = useCallback((current: T): T | undefined => {
		const next = redoStackRef.current[redoStackRef.current.length - 1];
		if (next === undefined) {
			return undefined;
		}
		redoStackRef.current.pop();
		undoStackRef.current.push(current);
		setLengths({ undo: undoStackRef.current.length, redo: redoStackRef.current.length });
		return next;
	}, []);

	const canUndo = lengths.undo > 0;
	const canRedo = lengths.redo > 0;

	return useMemo(
		() => ({
			canUndo,
			canRedo,
			push,
			undo,
			redo,
		}),
		[canUndo, canRedo, push, undo, redo],
	);
}

export {
	//,
	useUndoRedo,
};

export type {
	//,
	UseUndoRedoReturn,
};
