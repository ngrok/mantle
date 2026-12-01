---
"@ngrok/mantle-server-syntax-highlighter": patch
---

Parse JS, TS, JSX, and TSX for code folding with `@babel/parser` in place of `oxc-parser`, so a Node server build bundles the package with no bundler config.

`oxc-parser` loads a native `.node` binding or a WebAssembly fallback at run time. Next.js with Turbopack failed the build on them, so an app had to list the package in `serverExternalPackages`. A build that bundles each dependency, such as `@ngrok/app-server` with React Router or a React Router RSC build with `noExternal`, built without an error, but its server could not load the binding and silently rendered JSX and TSX code blocks with no folds. `@babel/parser` is plain JavaScript, so each of these builds now works and folds, and you can remove the `serverExternalPackages` entry.

The highlighted HTML and the folds do not change for code that parses, including decorators, `accessor` fields, and `import defer` and `import source` statements. A few rare TypeScript forms do not parse in Babel and render with no folds: a decorator on a rest parameter, a decorator with type arguments and no call (`@dec<T>`), a decorator on `declare class`, and a computed string enum member (`["Ready"] = 1`). Code with a syntax error can fold differently, because Babel and `oxc-parser` recover from errors in different ways. When code ends in the middle of a construct, such as an unclosed object or comment, Babel cannot recover, and the code block renders with no folds.
