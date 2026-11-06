import type { Plugin } from 'vite';

/**
 * Translate the films' on-screen words at the source without touching the 19 copy.ts files (src/cinema/kit/i18n.ts):
 * each `export const X = ...` becomes `export let   X = ...` (same columns, so stack traces and source maps still point
 * at the right place), and the module ends with `X = __localize(X, 'X')`. `__localize` returns its argument unless the
 * page started with `?lang=<id>`, so English runs exactly the code it always ran, on a dev server and in a build alike.
 * The language is a runtime choice: one server can render every language at once.
 */
export function filmCopyI18n(): Plugin {
  return {
    name: 'film-copy-i18n',
    enforce: 'pre',
    transform(code, id) {
      if (!/\/src\/cinema\/songs\/[^/]+\/copy\.ts$/.test(id.split('?')[0])) return null;
      const folder = /\/songs\/([^/]+)\/copy\.ts/.exec(id)![1];
      const names: string[] = [];
      const out = code.replace(/^export const (\w+)/gm, (_, n: string) => {
        names.push(n);
        return `export let   ${n}`;
      });
      if (!names.length) return null;
      const tail = names.map((n) => `${n} = __localize(${n}, ${JSON.stringify(`${folder}/${n}`)});`).join('\n');
      return { code: `${out}\nimport { __localize } from '../../kit/i18n.ts';\n${tail}\n`, map: null };
    },
  };
}
