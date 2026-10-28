// A dev server that never reloads its pages, for long renders and probes while the tree is being edited (a plain
// dev server reloads every open page on a source edit, which kills a render mid-film): no HMR, no file watching,
// so it keeps serving the code as it was when it started. Restart it to pick up edits.
//   npx vite --config tools/i18n/vite.norld.config.ts --port 5261 --strictPort --host 127.0.0.1
import base from '../../vite.config.ts';

type Env = { mode: string; command: 'build' | 'serve' };
export default (env: Env) => {
  const c = (base as unknown as (e: Env) => Record<string, any>)(env);
  return { ...c, server: { ...c.server, port: 5261, hmr: false, watch: { ignored: ['**/*'] } } };
};
