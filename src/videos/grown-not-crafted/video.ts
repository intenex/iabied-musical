import type { VideoDef } from '../../motion/video.ts';
import { theme } from '../../motion/kit/theme.ts';
import { plate } from '../../motion/kit/plate.ts';
import { seg } from '../../motion/math.ts';
import score from './score.ts';
import { buildAssets, type Assets, type F } from './shared.ts';
import { intro } from './v2/intro.ts';
import { verse1 } from './v2/verse1.ts';
import { pre1 } from './v2/pre.ts';
import { chorus, drop } from './v2/chorus.ts';
import { verse2 } from './v2/verse2.ts';
import { pre2 } from './v2/pre2.ts';
import { bridge } from './v2/bridge.ts';
import { outro } from './v2/outro.ts';

const video: VideoDef = {
  id: 'grown-not-crafted',
  title: 'Grown, Not Crafted',
  score,
  audio: {
    // Suno take 1; word and beat timing from tools/align
    src: '/audio/grown-not-crafted.m4a',
    timing: '/timing/grown-not-crafted.json',
  },
  setup(ctx) {
    ctx.cache.assets = buildAssets();
  },
  render(s, c, ctx) {
    let id = c.section.id;
    // a pickup ("It talks") pulls the chorus in ahead of its downbeat
    const ns = score.sections[score.sections.indexOf(c.section) + 1];
    if (ns?.kind === 'chorus') {
      const first = c.linesIn(ns.id)[0];
      if (first && c.t >= first.t0 - 0.12) id = ns.id;
    }
    const F: F = {
      s,
      c,
      th: theme(0),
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
        pre1(F);
        break;
      case 'ch1':
      case 'ch2':
      case 'ch3':
        chorus(F, id as 'ch1' | 'ch2' | 'ch3');
        break;
      case 'drop1':
      case 'drop2':
      case 'drop3':
        drop(F, id as 'drop1' | 'drop2' | 'drop3');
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
    // the plate chrome follows whichever stock the shot chose
    const bar = Math.max(0, Math.floor(c.bar));
    plate(s, theme(s.P.night > 0.5 ? 1 : 0), {
      number: 'III',
      title: 'Grown, Not Crafted',
      reveal: seg(c.bar, 0.4, 2.6),
      alpha: (1 - seg(c.bar, c.sec('outro').bar - 0.5, c.sec('outro').bar + 0.5)) * 0.9,
      caption: c.section.label.toUpperCase(),
      captionRight: `BAR ${String(bar + 1).padStart(3, '0')} · ${score.bpm} BPM · ${score.key.toUpperCase()}`,
    });
  },
};

export default video;
