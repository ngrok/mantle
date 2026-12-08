import { vi } from "vitest";

// Why: the test files share a worker (`isolate: false`). `tailwind-design-system.ts` keeps its
// worker, its verdict cache, and the first load error in module state, so one file's theme
// error would fail each later file. This setup file runs before each test file imports anything.
vi.resetModules();
