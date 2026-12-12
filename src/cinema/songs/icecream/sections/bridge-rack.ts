import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { label, fitText, env, rng } from './bridge-kit.ts';

/**
 * THE SPINNER RACK (builder E, the last shot: "Nobody would want to read a
 * story like that."). A drugstore wire spinner rack of retro sci-fi
 * paperbacks: the stories fiction prefers (robot revolts, evil executives,
 * the ironic wish). The book: the realistic outcome (an AI that just wants its
 * weird thing) makes no compelling narrative. The rack turns and stops on the
 * last slot: a blank cover nobody wrote. The wit is aimed at fiction.
 * Generic invented titles only; no real titles, authors or publishers.
 *
 *   const R = new SpinnerRack({ covers, header, blank, blankSub })   // copy.ts BRIDGE.rack
 *   group.add(R.group)            // stands on y = 0 at its origin; the blank faces +z at angle 0
 *   R.pose(t, { spin })           spin = the rack's rotation (radians; 0 = blank slot to +z)
 *   R.blankWorld()                world centre of the blank cover (for the camera)
 */

export interface Cover {
  title: string;
  by: string;
}

/** paperback size (m): a mass-market paperback */
const PB = { w: 0.108, h: 0.172, d: 0.022 };
const TIERS = [0.5, 0.78, 1.06, 1.34];
const RADIUS = 0.17;
/** the tier that holds the blank cover (index into TIERS) */
const BLANK_TIER = 2;
/** THE LYRIC'S ROOM (the rack's shot, 151.3-154.9; sweep 10 round 8). "Nobody would want to read a story like that."
 *  lay across the covers of the tier under the blank one in both aspects. The rack now carries books only from tier
 *  `fromTier` up (index into TIERS): below the blank cover and its tag there is the bare pole and the dark aisle, and
 *  the line sits there. `&rackroom=0` shows the old four tiers. */
export const RACK_ROOM = { fromTier: BLANK_TIER };
const ROOM_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('rackroom') !== '0';
/** is this tier built? */
const tierBuilt = (tier: number) => !ROOM_ON || tier >= RACK_ROOM.fromTier;

const ART: { sky: [string, string]; ink: string; draw: (c: CanvasRenderingContext2D, w: number, h: number, r: () => number) => void }[] = [
  // 0 · a giant robot over a city
  {
    sky: ['#FF9A3C', '#5B1E6E'],
    ink: '#FFE45C',
    draw: (c, w, h) => {
      c.fillStyle = '#1B0F2A';
      for (let i = 0; i < 9; i++) c.fillRect(i * (w / 9), h * (0.8 - (i % 3) * 0.05 - (i % 2) * 0.04), w / 9 - 6, h);
      c.fillStyle = '#2A1840';
      c.fillRect(w * 0.36, h * 0.42, w * 0.28, h * 0.3);
      c.fillRect(w * 0.41, h * 0.32, w * 0.18, h * 0.11);
      c.fillRect(w * 0.26, h * 0.44, w * 0.1, h * 0.22);
      c.fillRect(w * 0.64, h * 0.44, w * 0.1, h * 0.22);
      c.fillStyle = '#FFE45C';
      c.fillRect(w * 0.44, h * 0.36, w * 0.04, h * 0.02);
      c.fillRect(w * 0.52, h * 0.36, w * 0.04, h * 0.02);
    },
  },
  // 1 · a man in a suit, a skyscraper, a little robot on a leash
  {
    sky: ['#2DE2C8', '#0B1F3A'],
    ink: '#FFFFFF',
    draw: (c, w, h) => {
      c.fillStyle = '#081426';
      c.fillRect(w * 0.6, h * 0.25, w * 0.3, h);
      for (let y = 0; y < 14; y++) for (let x = 0; x < 4; x++) if ((x + y) % 3) {
        c.fillStyle = 'rgba(255,240,170,0.6)';
        c.fillRect(w * 0.63 + x * w * 0.065, h * 0.28 + y * h * 0.045, w * 0.03, h * 0.022);
      }
      c.fillStyle = '#0A0F18';
      c.beginPath();
      c.arc(w * 0.32, h * 0.47, w * 0.07, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(w * 0.18, h);
      c.lineTo(w * 0.2, h * 0.6);
      c.quadraticCurveTo(w * 0.32, h * 0.52, w * 0.44, h * 0.6);
      c.lineTo(w * 0.46, h);
      c.fill();
      c.fillStyle = '#FFFFFF';
      c.beginPath();
      c.moveTo(w * 0.32, h * 0.56);
      c.lineTo(w * 0.29, h * 0.6);
      c.lineTo(w * 0.32, h * 0.7);
      c.lineTo(w * 0.35, h * 0.6);
      c.fill();
    },
  },
  // 2 · a lamp, and a robot made of its smoke
  {
    sky: ['#B77BFF', '#1A0B33'],
    ink: '#FFE9A8',
    draw: (c, w, h) => {
      c.fillStyle = '#E8B04A';
      c.beginPath();
      c.ellipse(w * 0.5, h * 0.84, w * 0.22, h * 0.05, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(w * 0.7, h * 0.82);
      c.quadraticCurveTo(w * 0.85, h * 0.78, w * 0.82, h * 0.72);
      c.lineTo(w * 0.72, h * 0.8);
      c.fill();
      c.strokeStyle = 'rgba(220,230,255,0.85)';
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(w * 0.8, h * 0.72);
      c.bezierCurveTo(w * 0.9, h * 0.55, w * 0.3, h * 0.6, w * 0.5, h * 0.42);
      c.stroke();
      c.fillStyle = 'rgba(220,230,255,0.9)';
      c.fillRect(w * 0.4, h * 0.26, w * 0.2, h * 0.14);
      c.fillStyle = '#1A0B33';
      c.fillRect(w * 0.44, h * 0.31, w * 0.04, h * 0.02);
      c.fillRect(w * 0.52, h * 0.31, w * 0.04, h * 0.02);
    },
  },
  // 3 · rows of marching robots
  {
    sky: ['#FFD23F', '#C1440E'],
    ink: '#1B0F2A',
    draw: (c, w, h) => {
      for (let row = 0; row < 3; row++)
        for (let i = 0; i < 6 - row; i++) {
          const s = 1 - row * 0.25;
          const x = w * (0.12 + i * 0.16 + row * 0.05);
          const y = h * (0.86 - row * 0.12);
          c.fillStyle = `rgba(27,15,42,${1 - row * 0.25})`;
          c.fillRect(x, y - h * 0.14 * s, w * 0.09 * s, h * 0.1 * s);
          c.fillRect(x + w * 0.02 * s, y - h * 0.19 * s, w * 0.05 * s, h * 0.05 * s);
          c.fillRect(x + w * 0.01 * s, y - h * 0.04 * s, w * 0.025 * s, h * 0.05 * s);
          c.fillRect(x + w * 0.055 * s, y - h * 0.04 * s, w * 0.025 * s, h * 0.05 * s);
        }
    },
  },
  // 4 · one huge lens-eye
  {
    sky: ['#3C6E71', '#0D1B1E'],
    ink: '#F2F2F2',
    draw: (c, w, h) => {
      const g = c.createRadialGradient(w * 0.5, h * 0.6, 4, w * 0.5, h * 0.6, w * 0.32);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.18, '#FFC94A');
      g.addColorStop(0.55, '#7A3B00');
      g.addColorStop(1, '#0D1B1E');
      c.fillStyle = g;
      c.beginPath();
      c.arc(w * 0.5, h * 0.6, w * 0.32, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#9FB3B5';
      c.lineWidth = 12;
      c.beginPath();
      c.arc(w * 0.5, h * 0.6, w * 0.36, 0, Math.PI * 2);
      c.stroke();
    },
  },
  // 5 · a robot fist and a falling rocket
  {
    sky: ['#FF6FB5', '#2B0A3D'],
    ink: '#FFFFFF',
    draw: (c, w, h) => {
      c.fillStyle = '#2B0A3D';
      c.fillRect(w * 0.3, h * 0.55, w * 0.4, h * 0.45);
      c.fillRect(w * 0.26, h * 0.46, w * 0.48, h * 0.14);
      c.fillStyle = '#FF6FB5';
      for (let i = 0; i < 4; i++) c.fillRect(w * (0.29 + i * 0.115), h * 0.47, w * 0.08, h * 0.01);
      c.save();
      c.translate(w * 0.72, h * 0.3);
      c.rotate(0.7);
      c.fillStyle = '#E6ECF4';
      c.beginPath();
      c.moveTo(0, -h * 0.08);
      c.quadraticCurveTo(w * 0.04, -h * 0.03, w * 0.035, h * 0.05);
      c.lineTo(-w * 0.035, h * 0.05);
      c.quadraticCurveTo(-w * 0.04, -h * 0.03, 0, -h * 0.08);
      c.fill();
      c.restore();
    },
  },
];

function coverTexture(cv: Cover, k: number) {
  const a = ART[k % ART.length];
  return label(512, 816, (c, w, h) => {
    const r = rng(k * 13 + 3);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, a.sky[0]);
    g.addColorStop(1, a.sky[1]);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    a.draw(c, w, h, r);
    // halftone dots and wear (a well-thumbed pulp paperback)
    c.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < h; y += 9) for (let x = (y / 9) % 2 ? 4 : 0; x < w; x += 9) c.fillRect(x, y, 2, 2);
    c.strokeStyle = 'rgba(255,255,255,0.18)';
    c.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const y = r() * h;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(10 + r() * 20, y + r() * 6);
      c.stroke();
    }
    // the title band
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.fillRect(0, 26, w, 236);
    c.fillStyle = a.ink;
    c.textAlign = 'center';
    const words = cv.title.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const wd of words) {
      const t = cur ? `${cur} ${wd}` : wd;
      c.font = '900 92px "Big Shoulders Display"';
      if (c.measureText(t).width > w - 60 && cur) {
        lines.push(cur);
        cur = wd;
      } else cur = t;
    }
    lines.push(cur);
    // the title fills the band above the byline: every row's size and baseline come from how many rows there are, so a
    // three-row title can't run down onto the byline (it did: THE WISH THAT BACKFIRED over A CAUTIONARY TALE)
    const COVER = { top: 40, byline: 250, gap: 16, lead: 0.96 };
    const room = COVER.byline - 22 - COVER.gap - COVER.top;
    const size = Math.min(88, room / (lines.length * COVER.lead));
    lines.forEach((ln, i) => {
      fitText(c, ln, (p) => `900 ${p}px "Big Shoulders Display"`, size, w - 50);
      const y = COVER.top + size * 0.82 + i * size * COVER.lead;
      c.save();
      c.fillStyle = 'rgba(0,0,0,0.6)';
      c.fillText(ln, w / 2 + 4, y + 4);
      c.restore();
      c.fillStyle = a.ink;
      c.fillText(ln, w / 2, y);
    });
    c.font = '500 22px "Martian Mono"';
    c.fillStyle = 'rgba(255,255,255,0.85)';
    fitText(c, cv.by, (p) => `500 ${p}px "Martian Mono"`, 22, w - 50);
    c.fillText(cv.by, w / 2, COVER.byline);
    // price corner and a little rocket mark
    c.fillStyle = '#FFFFFF';
    c.beginPath();
    c.moveTo(w, 0);
    c.lineTo(w - 90, 0);
    c.lineTo(w, 90);
    c.fill();
    c.fillStyle = '#222';
    c.font = '700 26px "Big Shoulders Display"';
    c.textAlign = 'right';
    c.fillText('95¢', w - 8, 30);
  });
}

function blankTexture() {
  return label(512, 816, (c, w, h) => {
    c.fillStyle = '#EFEAE0';
    c.fillRect(0, 0, w, h);
    const r = rng(99);
    for (let i = 0; i < 1800; i++) {
      c.fillStyle = `rgba(0,0,0,${0.015 + r() * 0.03})`;
      c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
    c.strokeStyle = 'rgba(0,0,0,0.08)';
    c.lineWidth = 3;
    c.strokeRect(6, 6, w - 12, h - 12);
  });
}

function talkerTexture(main: string, sub: string) {
  return label(512, 200, (c, w, h) => {
    c.fillStyle = '#FFF3E2';
    c.beginPath();
    c.roundRect(4, 4, w - 8, h - 8, 18);
    c.fill();
    c.fillStyle = '#1B1420';
    c.textAlign = 'center';
    const px = fitText(c, main, (p) => `900 ${p}px "Big Shoulders Display"`, 84, w - 50);
    c.font = `900 ${px}px "Big Shoulders Display"`;
    c.fillText(main, w / 2, h * 0.55);
    fitText(c, sub, (p) => `500 ${p}px "Martian Mono"`, 26, w - 60);
    c.fillStyle = '#6A4E66';
    c.fillText(sub, w / 2, h * 0.84);
  });
}

function headerTexture(word: string) {
  return label(512, 160, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#FF9CC4');
    g.addColorStop(1, '#8FF0CF');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#1B1420';
    c.textAlign = 'center';
    const px = fitText(c, word, (p) => `900 ${p}px "Big Shoulders Display"`, 120, w - 40);
    c.font = `900 ${px}px "Big Shoulders Display"`;
    c.fillText(word, w / 2, h * 0.76);
  });
}

export class SpinnerRack {
  readonly group = new THREE.Group();
  private spinner = new THREE.Group();
  private blank: THREE.Mesh;

  constructor(o: { covers: Cover[]; header: string; blank: string; blankSub: string }) {
    const chrome = new THREE.MeshStandardMaterial({ color: '#D8DEE8', metalness: 1, roughness: 0.22, envMap: env(), envMapIntensity: 0.12 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.05, 32), new THREE.MeshStandardMaterial({ color: '#22252C', metalness: 0.5, roughness: 0.4, envMap: env(), envMapIntensity: 0.06 }));
    base.position.y = 0.025;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.75, 16), chrome);
    pole.position.y = 0.9;
    this.group.add(base, pole, this.spinner);
    const coverMats = o.covers.map((cv, k) => new THREE.MeshStandardMaterial({ map: coverTexture(cv, k), roughness: 0.55, envMap: env(), envMapIntensity: 0.05 }));
    const blankMat = new THREE.MeshStandardMaterial({ map: blankTexture(), roughness: 0.7, envMap: env(), envMapIntensity: 0.04, emissive: new THREE.Color('#FFFFFF'), emissiveIntensity: 0 });
    this.blankMat = blankMat;
    const pageMat = new THREE.MeshStandardMaterial({ color: '#EDE3CC', roughness: 0.9, envMap: env(), envMapIntensity: 0.02 });
    const bookG = new RoundedBoxGeometry(PB.w, PB.h, PB.d, 1, 0.002);
    const wireG = new THREE.CylinderGeometry(0.0022, 0.0022, 1, 6);
    const r = rng(5);
    let ci = 0;
    for (let face = 0; face < 4; face++) {
      const fa = (face * Math.PI) / 2;
      for (let tier = 0; tier < TIERS.length; tier++) {
        for (let col = 0; col < 2; col++) {
          // (a tier left out still takes its turn in the covers' order, so the tiers that stay keep their books)
          if (!tierBuilt(tier)) {
            ci++;
            continue;
          }
          const pocket = new THREE.Group();
          const x = (col - 0.5) * (PB.w + 0.028);
          pocket.position.set(Math.sin(fa) * RADIUS + Math.cos(fa) * x, TIERS[tier], Math.cos(fa) * RADIUS - Math.sin(fa) * x);
          pocket.rotation.y = fa;
          const isBlank = face === 0 && tier === BLANK_TIER && col === 1;
          // a stack of three copies leaning back in a wire pocket
          for (let s = 0; s < 3; s++) {
            const mats = [pageMat, pageMat, pageMat, pageMat, isBlank ? blankMat : coverMats[ci % coverMats.length], pageMat];
            const book = new THREE.Mesh(bookG, mats);
            book.position.set(0, PB.h / 2, -s * (PB.d + 0.002));
            book.rotation.x = -0.2;
            pocket.add(book);
            if (isBlank && s === 0) this.blank = book;
          }
          // wire pocket: the front lip and two side wires
          const lip = new THREE.Mesh(wireG, chrome);
          lip.scale.y = PB.w + 0.01;
          lip.rotation.z = Math.PI / 2;
          lip.position.set(0, 0.035, 0.03);
          const s1 = new THREE.Mesh(wireG, chrome);
          s1.scale.y = 0.09;
          s1.rotation.x = Math.PI / 2 - 0.4;
          s1.position.set(-PB.w / 2 - 0.004, 0.02, -0.01);
          const s2 = s1.clone();
          s2.position.x = PB.w / 2 + 0.004;
          pocket.add(lip, s1, s2);
          this.spinner.add(pocket);
          if (isBlank) {
            const tt = talkerTexture(o.blank, o.blankSub);
            this.talkMat = new THREE.MeshStandardMaterial({ map: tt, emissiveMap: tt, roughness: 0.6, envMap: env(), envMapIntensity: 0.04, emissive: new THREE.Color('#FFFFFF'), emissiveIntensity: 0.05 });
            const talk = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.06), this.talkMat);
            talk.position.set(0, -0.012, 0.045);
            talk.rotation.x = -0.15;
            pocket.add(talk);
          }
          if (!isBlank) ci++;
          void r;
        }
      }
      // the rack's arms (a ring per tier)
    }
    for (const y of TIERS.filter((_, i) => tierBuilt(i))) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(RADIUS + 0.01, 0.003, 6, 48), chrome);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y + 0.03;
      this.spinner.add(ring);
    }
    // the header: a four-sided sign on top
    const hm = new THREE.MeshStandardMaterial({ map: headerTexture(o.header), roughness: 0.5, envMap: env(), envMapIntensity: 0.05, emissive: new THREE.Color('#FFFFFF'), emissiveIntensity: 0.08 });
    hm.emissiveMap = hm.map;
    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.3), [hm, hm, chrome, chrome, hm, hm]);
    hb.position.y = 1.72;
    this.spinner.add(hb);
    this.blank ??= new THREE.Mesh();
  }
  private blankMat: THREE.MeshStandardMaterial;
  private talkMat!: THREE.MeshStandardMaterial;

  blankWorld(out = new THREE.Vector3()) {
    return this.blank.getWorldPosition(out);
  }

  pose(t: number, o: { spin: number; blankGlow: number }) {
    this.spinner.rotation.y = o.spin;
    this.blankMat.emissiveIntensity = 0.12 * o.blankGlow;
    this.talkMat.emissiveIntensity = 0.05 + 0.1 * o.blankGlow;
    void t;
  }
}
