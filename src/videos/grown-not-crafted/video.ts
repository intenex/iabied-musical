import type { VideoDef } from '../../motion/video.ts';
import { applyTheme, theme } from '../../motion/kit/theme.ts';
import { plate } from '../../motion/kit/plate.ts';
import { seg } from '../../motion/math.ts';
import score from './score.ts';
import { buildAssets, type Assets, type F } from './shared.ts';
import { intro, pre, verse1 } from './scenes-a.ts';
import { chorus, drop } from './scenes-b.ts';
import { pre2, verse2 } from './scenes-c.ts';
import { bridge, outro } from './scenes-d.ts';

const video: VideoDef = {
  id: 'grown-not-crafted',
  title: 'Grown, Not Crafted',
  score,
  audio: {
    src: '/audio/grown-not-crafted.scratch.m4a',
    events: '/audio/grown-not-crafted.events.json',
    timing: '/timing/grown-not-crafted.json',
  },
  setup(ctx) {
    ctx.cache.assets = buildAssets();
  },
  render(s, c, ctx) {
    const id = c.section.id;
    const nightSections = ['drop1', 'drop2', 'drop3', 'bridge', 'ch3', 'outro'];
    let night = nightSections.includes(id) ? 1 : 0;
    if (id === 'ch1' || id === 'ch2') night = seg(c.rel(id), 0.5, 3.5);
    const th = theme(night);
    applyTheme(s, th);
    const F: F = {
      s,
      c,
      th,
      ink: s.ink.ctx,
      glow: s.glow.ctx,
      hud: s.hud.ctx,
      cache: ctx.cache.assets as Assets,
      ctx,
    };
    switch (id) {
      case 'intro':
        intro(F);
        break;
      case 'v1':
        verse1(F);
        break;
      case 'pre1':
        pre(F, 'pre1');
        break;
      case 'ch1':
      case 'ch2':
      case 'ch3':
        chorus(F, id);
        break;
      case 'drop1':
      case 'drop2':
      case 'drop3':
        drop(F, id);
        break;
      case 'v2':
        verse2(F);
        break;
      case 'pre2':
        pre2(F);
        break;
      case 'bridge':
        bridge(F);
        break;
      case 'outro':
        outro(F);
        break;
    }
    const bar = Math.max(0, Math.floor(c.bar));
    plate(s, th, {
      number: 'III',
      title: 'Grown, Not Crafted',
      reveal: seg(c.bar, 0.4, 2.6),
      alpha: 1 - seg(c.bar, 110.5, 111.5),
      caption: c.section.label.toUpperCase(),
      captionRight: `BAR ${String(bar + 1).padStart(3, '0')} · ${score.bpm} BPM · ${score.key.toUpperCase()}`,
    });
  },
};

export default video;
