// Why a declaration in this module: browser source has no Node types, and only this module reads `process`.
declare const process: { env: { NODE_ENV?: string } };

/**
 * `true` outside a production build. Guard each dev-only message with it, as
 * in `invariant(ok, IS_DEV ? "message" : undefined)`: a production Vite build
 * replaces `process.env.NODE_ENV`, folds the guard to `undefined`, and drops
 * the message. Vite also replaces it in dev client code, and Node defines it
 * for SSR, so the read does not throw.
 */
export const IS_DEV = process.env.NODE_ENV !== "production";
