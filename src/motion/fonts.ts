// Self-hosted variable fonts (OFL). Loaded explicitly so offline renders are
// deterministic and the first frame never draws with a fallback face.

interface FontSpec {
  family: string;
  file: string;
  style: 'normal' | 'italic';
  weight: string;
  stretch?: string;
}

const SPECS: FontSpec[] = [
  { family: 'Fraunces', file: 'Fraunces-normal.woff2', style: 'normal', weight: '100 900' },
  { family: 'Fraunces', file: 'Fraunces-italic.woff2', style: 'italic', weight: '100 900' },
  { family: 'Martian Mono', file: 'MartianMono-normal.woff2', style: 'normal', weight: '100 800', stretch: '75% 112.5%' },
  { family: 'Inter Tight', file: 'InterTight-normal.woff2', style: 'normal', weight: '100 900' },
  { family: 'Inter Tight', file: 'InterTight-italic.woff2', style: 'italic', weight: '100 900' },
  { family: 'Big Shoulders Display', file: 'BigShouldersDisplay-normal.woff2', style: 'normal', weight: '100 900' },
  { family: 'Besley', file: 'Besley-normal.woff2', style: 'normal', weight: '400 900' },
  { family: 'Jost', file: 'Jost-normal.woff2', style: 'normal', weight: '100 900' },
];

let loading: Promise<void> | null = null;

export function loadFonts(base = '/fonts/'): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    const faces = SPECS.map((s) => {
      const f = new FontFace(s.family, `url(${base}${s.file}) format('woff2')`, {
        style: s.style,
        weight: s.weight,
        stretch: s.stretch ?? 'normal',
        display: 'block',
      });
      return f.load().then((ff) => {
        document.fonts.add(ff);
      });
    });
    await Promise.all(faces);
    // warm up canvas font caches for a few weights
    const c = document.createElement('canvas').getContext('2d')!;
    for (const fam of ['Fraunces', 'Martian Mono', 'Inter Tight', 'Big Shoulders Display', 'Besley', 'Jost']) {
      for (const w of [200, 400, 700, 900]) {
        c.font = `${w} 32px "${fam}"`;
        c.fillText('Aa', 0, 0);
      }
    }
    await document.fonts.ready;
  })();
  return loading;
}
