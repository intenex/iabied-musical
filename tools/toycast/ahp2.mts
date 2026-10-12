// ahp2.mts <repo> <id> <who> t...: approxHeadPure from that checkout's perform.ts
const [repo, id, who, ...ts] = process.argv.slice(2);
const { loadScene } = await import('./scene.mts');
const { approxHeadPure } = await import(repo + '/src/cinema/look/toy/perform.ts');
const scene = loadScene(id) as any;
for (const t of ts.map(Number)) { const h = approxHeadPure(scene, who, t); console.log(t, h ? h.toArray().map((v: number) => v.toFixed(3)).join(',') : '-'); }
