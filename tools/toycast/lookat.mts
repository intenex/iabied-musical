// lookat.mts <id> <who> <t...>: the Director's look and the Blocking's look/hold for an actor at given times, and the shot
const { loadScene } = await import('./scene.mts');
const [id, who, ...ts] = process.argv.slice(2);
const scene = loadScene(id) as any;
for (const t of ts.map(Number)) {
  const st = scene.blocking.at(t).actors[who];
  const sh = scene.director.shot(t);
  console.log(t, 'dir.lookAt', scene.director.actor(who, t).lookAt, 'blk.look', st?.look, 'to', st?.to, 'shot', sh.kind, sh.subject, sh.t0, sh.t1);
}
