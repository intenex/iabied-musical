import * as THREE from 'three';
import { familyEyeIrisRadius, familyEyeTexture, familySkinResponse, type familyMaterials } from './family-materials.ts';
import type { FacePerformance } from './family-performance-model.ts';
import { updateDeformedNormals } from './deformed-normals.ts';
import { familyLidDetail } from './family-face-detail.ts';
import { familySurfaceX } from './family-surface-geometry.ts';

type Materials = ReturnType<typeof familyMaterials>;
type Point = [number, number, number];
type Expression = Pick<FacePerformance, 'smile' | 'worry' | 'aperture' | 'lids' | 'blink'> & Partial<Pick<FacePerformance, 'jawOpen' | 'cheekRaise' | 'lipPress' | 'mouthCorners' | 'browInner' | 'browOuter'>>;
const clamp = THREE.MathUtils.clamp;
const smooth = (v: number) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const field = (x: number, y: number, cx: number, cy: number, wx: number, wy: number) => Math.exp(-(((x - cx) / wx) ** 2) - ((y - cy) / wy) ** 2);

/** Independent homepage sculpt. All points, including lip and orbital borders,
 * pass through this same anatomical deformation; no accumulated frame deltas. */
export function familyFaceSculpt(child: boolean) {
  const rx = child ? .272 : .276, ry = child ? .293 : .315, lower = child ? .255525 : ry * .91, rz = child ? .234 : .238;
  // A compact opening wraps a curved globe; the temporal white is a small
  // crescent rather than the former broad capsule. The cranial dome
  // and the authored eye line stay fixed.
  const mouthWidth = child ? .080 : .078, eyeWidth = child ? .066 : .064;
  const eyeX = .108, eyeY = .030, eyeRadius = child ? .130 : .138;
  // Seat the aperture 0.4mm inside the analytic sphere so the retained globe's
  // finite triangles overlap the skin margin even at near-tangent views.
  const top = child ? .052 : .047, bottom = child ? .032 : .029, lidArchPower = child ? .56 : .60, rimClearance = -.0004;
  const browY = child ? .116 : .122;
  const shape = (value: number, knots: readonly (readonly [number, number])[]) => {
    const t = clamp(value, knots[0][0], knots[knots.length - 1][0]);
    let i = 0; while (i < knots.length - 2 && t > knots[i + 1][0]) i++;
    const a = knots[i], b = knots[i + 1], before = knots[Math.max(0, i - 1)], after = knots[Math.min(knots.length - 1, i + 2)];
    const u = (t - a[0]) / (b[0] - a[0]), span = b[0] - a[0];
    const da = (b[1] - before[1]) / (b[0] - before[0]);
    const db = i === knots.length - 2 && b[0] === 0 ? 0 : (after[1] - a[1]) / (after[0] - a[0]);
    return (2 * u ** 3 - 3 * u ** 2 + 1) * a[1] + (u ** 3 - 2 * u ** 2 + u) * span * da + (-2 * u ** 3 + 3 * u ** 2) * b[1] + (u ** 3 - u ** 2) * span * db;
  };
  // The child's broad cheek sits below the eye, then turns into a smaller jaw.
  // A shorter lower span and a wider near-chin return flatten the bulb's lowest
  // arc without moving the skull, apertures or mouth deformation bindings.
  const width = (y: number) => y >= 0 ? rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2)) : rx * shape(y / lower, child
    ? [[-1, 0], [-.94, .34], [-.82, .59], [-.65, .74], [-.43, .88], [-.14, 1.008], [0, 1]]
    : [[-1, 0], [-.94, .28], [-.82, .56], [-.65, .77], [-.43, .93], [-.20, 1.008], [0, 1]]);
  const depth = (y: number) => y >= 0 ? rz * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2)) : rz * shape(y / lower, child
    ? [[-1, 0], [-.92, .40], [-.76, .65], [-.57, .80], [-.30, .955], [0, 1]]
    : [[-1, 0], [-.92, .38], [-.76, .66], [-.57, .83], [-.30, .96], [0, 1]]);
  const base = (x: number, y: number) => {
    const w = Math.max(.0001, width(y)), u = clamp(x / w, -1, 1), front = Math.sqrt(Math.max(0, 1 - u * u));
    // A broad facial mask has an upper-face plane, cheek shelf, muzzle and
    // distinct mandibular return. It is not an ellipsoid displaced at the lips.
    const planeExponent = THREE.MathUtils.lerp(3.4, 2, smooth((y - .105) / .10));
    const plane = depth(y) * Math.max(0, 1 - Math.abs(u) ** planeExponent) ** .52;
    // The cheek has a malar shelf under the orbit and a softer lower pad.
    // The nose, philtrum and chin interrupt the old uniformly inflated muzzle.
    // These are broad, continuous volumes in the one skin surface.
    const noseToCorner = .042 + .65 * clamp(-y - .066, 0, .10);
    const nasolabial = Math.exp(-(((Math.abs(x) - noseToCorner) / (child ? .021 : .018)) ** 2)) * Math.exp(-(((y + .105) / .043) ** 2));
    const sculpt = (child ? .013 : .015) * field(x, y, 0, .003, .034, .067)
      + (child ? .034 : .032) * field(x, y, 0, -.047, .045, .031)
      + (child ? .009 : .008) * (field(x, y, -.030, -.065, .023, .021) + field(x, y, .030, -.065, .023, .021))
      + (child ? .038 : .030) * (field(x, y, -.145, -.071, .094, .072) + field(x, y, .145, -.071, .094, .072))
      + (child ? .010 : .017) * (field(x, y, -.130, -.024, .071, .035) + field(x, y, .130, -.024, .071, .035))
      - (child ? .003 : .008) * (field(x, y, -.177, -.137, .065, .059) + field(x, y, .177, -.137, .065, .059))
      + (child ? .005 : .003) * field(x, y, 0, -.145, .118, .057)
      + (child ? .010 : .007) * field(x, y, 0, -.105, .106, .054)
      - (child ? .0025 : .0010) * nasolabial
      - (child ? .003 : .005) * field(x, y, 0, -.177, .069, .017)
      + (child ? .022 : .028) * field(x, y, 0, -.218, .080, .046)
      - .010 * (field(x, y, -eyeX, eyeY, .076, .052) + field(x, y, eyeX, eyeY, .076, .052))
      + .014 * (field(x, y, -.103, .089, .089, .044) + field(x, y, .103, .089, .089, .044));
    // Keep the smooth socket foundation as a surface constraint. Larger nose
    // and cheek volumes blend around it; the adult keeps a broad warm muzzle.
    const orbit = Math.max(...[-1, 1].map(side => smooth((.095 - Math.abs(x - side * eyeX)) / .025) * smooth((.080 - Math.abs(y - eyeY)) / .025)));
    const orbitalFoundation = (child ? .010 : .006) * field(x, y, 0, .002, .043, .065)
      + (child ? .025 : .010) * field(x, y, 0, -.046, .054, .035)
      + (child ? .009 : .0045) * (field(x, y, -.030, -.065, .028, .024) + field(x, y, .030, -.065, .028, .024))
      + (child ? .037 : .033) * (field(x, y, -.145, -.065, .102, .088) + field(x, y, .145, -.065, .102, .088))
      - (child ? .002 : .003) * (field(x, y, -.202, -.134, .065, .078) + field(x, y, .202, -.134, .065, .078))
      + (child ? .007 : .004) * field(x, y, 0, -.145, .135, .066)
      + (child ? .014 : .009) * field(x, y, 0, -.103, .150, .080)
      + (child ? 0 : .006) * (field(x, y, -.063, -.075, .065, .060) + field(x, y, .063, -.075, .065, .060))
      + (child ? .018 : .023) * field(x, y, 0, -.218, .083, .052)
      - .010 * (field(x, y, -eyeX, eyeY, .076, .052) + field(x, y, eyeX, eyeY, .076, .052))
      + .014 * (field(x, y, -.103, .089, .089, .044) + field(x, y, .103, .089, .089, .044));
    // The adult now uses its authored cheek/muzzle planes outside the functional
    // orbit, instead of flattening nearly all of them back into the foundation.
    const foundation = THREE.MathUtils.lerp(orbitalFoundation, sculpt, (child ? 1 : .65) * (1 - orbit));
    // The larger eye lives in a clear brow shelf and a small rounded nose.
    // Adjacent nasal planes and the lower cheek return inward, so readable
    // features come from turning the surface rather than inflating the mask.
    // The outer temple, forehead, jaw and silhouette retain their old envelope.
    const featureEnvelope = (1 - smooth((Math.abs(x) - .175) / .035)) * smooth((y + .185) / .055) * (1 - smooth((y - .130) / .040));
    // One broad nasal wedge joins the medial cheeks. The short tip sits above
    // a soft alar return; the higher cheek then turns into the retained jaw.
    const features = (child ? .005 : .007) * field(x, y, 0, .001, .043, .063)
      + (child ? .010 : .014) * field(x, y, 0, -.047, .043, .027)
      + .004 * (field(x, y, -.034, -.062, .025, .020) + field(x, y, .034, -.062, .025, .020))
      - .004 * (field(x, y, -.061, -.065, .025, .033) + field(x, y, .061, -.065, .025, .033))
      - .0045 * field(x, y, 0, -.088, .039, .015)
      + (child ? .008 : .009) * (field(x, y, -.133, -.048, .079, .044) + field(x, y, .133, -.048, .079, .044))
      - (child ? .005 : .007) * (field(x, y, -.160, -.129, .073, .048) + field(x, y, .160, -.129, .073, .048))
      + .004 * field(x, y, 0, -.133, .089, .035)
      - .003 * field(x, y, 0, -.178, .073, .018)
      + .006 * (field(x, y, -eyeX, browY - .012, .082, .037) + field(x, y, eyeX, browY - .012, .082, .037));
    return plane + (foundation + features * featureEnvelope) * front * front;
  };
  // Fit the full globe to the neutral 3D perimeter, including the facial
  // tangent. A center fixed on the eye's XY axis placed the nasal edge tens of
  // millimetres behind the face while the temporal edge protruded from it.
  const perimeter = Array.from({ length: 24 }, (_, i) => {
    const angle = i / 24 * Math.PI * 2, sine = Math.sin(angle);
    const x = eyeX + eyeWidth * Math.cos(angle), y = eyeY + (sine >= 0 ? top : -bottom) * Math.abs(sine) ** (2 * lidArchPower);
    return [x, y, base(x, y)] as Point;
  });
  let globeCenterX = eyeX, globeCenterY = eyeY, globeZ = base(eyeX, eyeY) - eyeRadius + .005;
  for (let iteration = 0; iteration < 16; iteration++) {
    const system = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
    for (const [x, y, z] of perimeter) {
      const dx = x - globeCenterX, dy = y - globeCenterY, depth = Math.sqrt(Math.max(.0001, eyeRadius ** 2 - dx * dx - dy * dy));
      const jacobian = [dx / depth, dy / depth, 1], residual = z - globeZ - depth;
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) system[row][col] += jacobian[row] * jacobian[col];
        system[row][3] += jacobian[row] * residual;
      }
    }
    for (let column = 0; column < 3; column++) {
      let pivot = column;
      for (let row = column + 1; row < 3; row++) if (Math.abs(system[row][column]) > Math.abs(system[pivot][column])) pivot = row;
      [system[column], system[pivot]] = [system[pivot], system[column]];
      const divisor = system[column][column];
      if (Math.abs(divisor) < 1e-10) break;
      for (let col = column; col < 4; col++) system[column][col] /= divisor;
      for (let row = 0; row < 3; row++) if (row !== column) {
        const factor = system[row][column];
        for (let col = column; col < 4; col++) system[row][col] -= factor * system[column][col];
      }
    }
    globeCenterX = clamp(globeCenterX + clamp(system[0][3], -.035, .035), -.035, .15);
    globeCenterY = clamp(globeCenterY + clamp(system[1][3], -.035, .035), -.12, .10);
    globeZ = clamp(globeZ + clamp(system[2][3], -.035, .035), -.06, .22);
  }
  const globeSurface = (x: number, y: number, side: number) => globeZ + Math.sqrt(Math.max(.00001, eyeRadius ** 2 - (x - side * globeCenterX) ** 2 - (y - globeCenterY) ** 2));
  const perimeterError = perimeter.map(([x, y, z]) => globeSurface(x, y, 1) - z);
  const eyeArch = (x: number, side: number) => { const u = clamp((x - side * eyeX) / eyeWidth, -1, 1); return Math.max(0, 1 - u * u) ** lidArchPower; };
  const mouthSeam = (_x: number) => -.136;
  const restSurface = (x: number, y: number) => {
    let z = base(x, y);
    // A continuous orbital band returns from the face onto the globe itself.
    // Physical normal distance to the almond gives a broad smooth socket; a
    // vertical-distance field at its corner would pinch into radial creases.
    for (const side of [-1, 1]) {
      const dx = x - side * eyeX, dy = y - eyeY, h = dy >= 0 ? top : bottom;
      const q = (dx / eyeWidth) ** 2 + (Math.abs(dy) / h) ** (1 / lidArchPower);
      const gradient = Math.hypot(2 * dx / eyeWidth ** 2, (Math.abs(dy) / h) ** (1 / lidArchPower - 1) / (h * lidArchPower));
      const distance = (q - 1) / Math.max(1, gradient);
      const band = Math.exp(-((distance / .036) ** 2)) * smooth((eyeWidth + .060 - Math.abs(dx)) / .030) * smooth((eyeRadius * .95 - Math.hypot(dx, dy)) / .020);
      const difference = globeSurface(x, y, side) + rimClearance - z;
      const outward = difference <= 0 ? 0 : difference < .002 ? difference * difference / .004 : difference - .001;
      z += outward * band;
    }
    const arch = Math.max(0, 1 - (x / mouthWidth) ** 2), seam = mouthSeam(x);
    if (child) {
      const cupid = 1 - .34 * Math.exp(-((x / .018) ** 2));
      z += arch * (.0072 * cupid * Math.exp(-(((y - seam - .008) / .010) ** 2))
        + .0085 * Math.exp(-(((y - seam + .012) / .015) ** 2)));
    } else {
      // A quiet adult mouth has one shallow crease below a clean philtrum.
      // The former paired upper roll and heavy lower roll caught the key as
      // stacked dark ridges, overwhelming the small concerned expression.
      z += arch * (.0015 * Math.exp(-(((y - seam - .006) / .012) ** 2))
        + .0042 * Math.exp(-(((y - seam + .012) / .017) ** 2))
        - .0012 * Math.exp(-(((y - seam) / .004) ** 2)));
    }
    return z;
  };
  let expression: Required<Expression> = { smile: 0, worry: 0, aperture: 0, lids: 1, blink: 0, jawOpen: 0, cheekRaise: 0, lipPress: 0, mouthCorners: [0, 0], browInner: [0, 0], browOuter: [0, 0] };
  let fullJawAngle = 0, fullJawCosine = 1, fullJawSine = 0;
  const set = (pose: Expression) => {
    expression = { ...pose, jawOpen: pose.jawOpen ?? pose.aperture * .7, cheekRaise: pose.cheekRaise ?? pose.smile * (1 - pose.worry), lipPress: pose.lipPress ?? pose.worry * .65, mouthCorners: pose.mouthCorners ?? [pose.smile * .8 - pose.worry * .6, pose.smile * .8 - pose.worry * .6], browInner: pose.browInner ?? [pose.worry * .7, pose.worry * .7], browOuter: pose.browOuter ?? [-pose.worry * .3, -pose.worry * .3] };
    fullJawAngle = .34 * expression.jawOpen + .10 * expression.aperture;
    fullJawCosine = Math.cos(fullJawAngle); fullJawSine = Math.sin(fullJawAngle);
  };
  const bind = (x: number, y: number, z: number, front = true) => {
    const fw = front ? 1 : .16;
    const jawBase = smooth((-y - .078) / .105), seam = mouthSeam(x);
    const oralInfluence = (front ? 1 : 0) * (1 - smooth((Math.abs(x) - mouthWidth - .010) / .060)) * smooth((y + .200) / .064);
    const cornerReturn = 1 - smooth((Math.abs(x) / mouthWidth - .79) / .21);
    const jaw = y >= seam ? jawBase * (1 - oralInfluence) : THREE.MathUtils.lerp(jawBase, cornerReturn, oralInfluence);
    return { x, y, z, direction: Math.tanh(x / .039),
      cheek: (field(x, y, -.147, -.060, .089, .071) + field(x, y, .147, -.060, .089, .071)) * fw,
      malar: (field(x, y, -.128, -.031, .073, .040) + field(x, y, .128, -.031, .073, .040)) * fw,
      buccal: (field(x, y, -.155, -.123, .077, .052) + field(x, y, .155, -.123, .077, .052)) * fw,
      cornerLeft: field(x, y, -mouthWidth, -.130, .048, .048) * fw,
      cornerRight: field(x, y, mouthWidth, -.130, .048, .048) * fw,
      muzzle: field(x, y, 0, -.137, .124, .062) * fw,
      mentalis: field(x, y, 0, -.190, .079, .038) * fw,
      browLeft: field(x, y, -eyeX, browY - .012, .088, .060) * fw,
      browRight: field(x, y, eyeX, browY - .012, .088, .060) * fw,
      inner: clamp((.165 - Math.abs(x)) / .115, 0, 1),
      jaw,
      lowerLip: y < seam ? field(x, y, 0, seam - .011, .11, .036) : 0,
      lipRoll: Math.max(0, 1 - (x / mouthWidth) ** 2) * Math.exp(-(((y - seam - (y >= seam ? .009 : -.013)) / .011) ** 2)) * fw,
      arch: Math.max(0, 1 - (x / (mouthWidth * 1.1)) ** 2),
    };
  };
  const softTissue = (b: ReturnType<typeof bind>, target: Point): Point => {
    const e = expression;
    const x = b.x + b.direction * (e.cheekRaise * (.005 * b.cheek - .003 * b.buccal) + .012 * e.smile * b.muzzle - .006 * e.lipPress * b.muzzle);
    let y = b.y + e.cheekRaise * (.010 * b.cheek + .012 * b.malar - .003 * b.buccal) + .032 * (e.mouthCorners[0] * b.cornerLeft + e.mouthCorners[1] * b.cornerRight) + (child ? .0035 : .0015) * e.lipPress * b.mentalis;
    // Warmth gathers flesh on the malar shelf and draws the lower pad back.
    // The cheek changes shape rather than translating as one inflated ball;
    // a pressed mouth rolls its vermilion inward while retaining a soft rim.
    let z = b.z + e.cheekRaise * (.002 * b.cheek + .010 * b.malar - .004 * b.buccal) - (child ? .002 : .0008) * e.lipPress * b.muzzle
      + ((child ? .0035 : .0015) * e.cheekRaise * (1 - e.lipPress) - (child ? .0030 : .0009) * e.lipPress) * b.lipRoll
      + .004 * (Math.max(0, e.mouthCorners[0]) * b.cornerLeft + Math.max(0, e.mouthCorners[1]) * b.cornerRight)
      + (child ? .0045 : .0015) * e.lipPress * b.mentalis;
    for (let side = 0; side <= 1; side++) {
      const brow = side === 0 ? b.browLeft : b.browRight;
      y += brow * (.044 * e.browInner[side] * b.inner + .024 * e.browOuter[side] * (1 - b.inner));
      z += brow * (.005 * Math.max(0, e.browInner[side]) - .003 * e.browOuter[side]);
    }
    target[0] = x; target[1] = y; target[2] = z; return target;
  };
  const applyBound = (b: ReturnType<typeof bind>, target: Point = [0, 0, 0]): Point => {
    const e = expression;
    softTissue(b, target);
    let y = target[1], z = target[2];
    const angle = fullJawAngle * b.jaw;
    // The mandibular rotation takes the lip, fold and chin together.
    const cosine = angle === 0 ? 1 : b.jaw === 1 ? fullJawCosine : Math.cos(angle);
    const sine = angle === 0 ? 0 : b.jaw === 1 ? fullJawSine : Math.sin(angle);
    const dy = y + .065, dz = z - .015;
    y = -.065 + dy * cosine - dz * sine;
    z = .015 + dy * sine + dz * cosine;
    y -= (.024 * e.aperture * (1 - e.lipPress * .85) + .009 * e.smile * (1 - e.lipPress) ** 2) * b.arch * b.lowerLip;
    target[1] = y; target[2] = z; return target;
  };
  const deform = (x: number, y: number, z: number, front = true): Point => applyBound(bind(x, y, z, front));

  const lidBorder = (x: number, upper: boolean, side: number) => {
    const e = expression, arch = eyeArch(x, side);
    const cheek = e.cheekRaise * .006;
    const openTop = top * e.lids - cheek, openBottom = bottom * e.lids - cheek * .35;
    const nasal = clamp((1 - side * (x - side * eyeX) / eyeWidth) * .5, 0, 1), eye = side < 0 ? 0 : 1;
    // Raised outer brows open a curious hood. Concern presses its temporal
    // half while the raised inner brow remains visible above it. Both shaped
    // margins still meet the same retained globe and retire during a blink.
    const adultConcern = child ? 0 : .006 * smooth((e.worry - .35) / .45);
    const hood = .0035 * Math.max(0, e.browOuter[eye]) - .0030 * e.worry * (1 - nasal) - .0015 * e.lipPress - adultConcern * (1 - .25 * nasal);
    const y = eyeY + ((upper ? openTop - e.blink * (openTop + openBottom) : -openBottom + e.blink * .003)
      + (1 - e.blink) * (upper ? hood : .0012 * e.lipPress)) * arch;
    const point = deform(x, y, globeSurface(x, y, side) + rimClearance);
    // The moving margin stays seated on the retained globe. Keeping the old
    // forward Z after a brow lift left an air gap visible in oblique turns.
    point[2] = globeSurface(point[0], point[1], side) + rimClearance;
    return point;
  };
  const mouthBindings = new Map<number, ReturnType<typeof bind>>();
  const mouthBorder = (x: number, upper: boolean) => {
    let binding = mouthBindings.get(x);
    if (!binding) { binding = bind(x, mouthSeam(x), restSurface(x, mouthSeam(x))); mouthBindings.set(x, binding); }
    const e = expression, b = binding;
    const point = softTissue(b, [0, 0, 0]);
    const cornerY = point[1], cornerZ = point[2];
    if (upper) point[1] += .0020 * e.aperture;
    else {
      const arch = Math.max(0, 1 - (x / mouthWidth) ** 2);
      const py = point[1] + .065, pz = point[2] - .015;
      point[1] = -.065 + py * fullJawCosine - pz * fullJawSine
        - (.024 * e.aperture * (1 - e.lipPress * .85) + .009 * e.smile * (1 - e.lipPress) ** 2) * arch;
      point[2] = .015 + py * fullJawSine + pz * fullJawCosine;
    }
    // Both borders close at the same mobile commissure.
    const corner = smooth((Math.abs(x) / mouthWidth - .79) / .21);
    point[1] = THREE.MathUtils.lerp(point[1], cornerY, corner);
    point[2] = THREE.MathUtils.lerp(point[2], cornerZ, corner);
    return point;
  };
  return { rx, ry, lower, mouthWidth, eyeWidth, eyeX, eyeY, eyeRadius, globeCenterX, globeCenterY, globeZ, perimeterError, top, bottom, browY, rimClearance, width, depth, base, restSurface, eyeArch, mouthSeam, set, bind, applyBound, deform, globeSurface, lidBorder, mouthBorder };
}

function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, name: string) {
  // Covers the complete authored head and its maximum jaw/lid excursions.
  // Dynamic buffers therefore never leave a raycaster's lazily cached bound.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), .60);
  const result = new THREE.Mesh(geometry, material); result.name = name; result.castShadow = true; result.receiveShadow = true; result.frustumCulled = false; parent.add(result); return result;
}

/** One retained skin topology surrounds both orbital and oral openings.
 * Eyelid draw patches share the master position/normal/color buffers exactly. */
export function createFamilyFaceRig(group: THREE.Group, child: boolean, materials: Materials) {
  const sculpt = familyFaceSculpt(child), skin = child ? materials.childSkin : materials.skin;
  const ocularScale = child ? .193 : .200;
  const lip = child ? materials.childLips : materials.lips, skinColor = skin.color;
  const material = familySkinResponse(skin.clone()); material.color.set('#ffffff'); material.vertexColors = true;
  const color = new THREE.Color(), blush = new THREE.Color(child ? '#ce8a72' : '#c18170'), turnColor = new THREE.Color(child ? '#b88770' : '#ad7868'), lipColor = lip.color, seamColor = materials.mouth.color;
  const lidColor = skinColor.clone().lerp(seamColor, .74);
  const lidWarmth = skinColor.clone().lerp(lipColor, .56);
  const skinAt = (x: number, y: number, target: THREE.Color) => {
    target.copy(skinColor).lerp(blush, .28 * (field(x, y, -.147, -.057, .105, .081) + field(x, y, .147, -.057, .105, .081)));
    // Broad pigment variation supports the high cheek and nasal wing without
    // painting a shadow or a circular blush patch onto the turning head.
    target.lerp(turnColor, .14 * (field(x, y, -.205, -.043, .071, .131) + field(x, y, .205, -.043, .071, .131))
      + .10 * (field(x, y, -.049, -.071, .028, .029) + field(x, y, .049, -.071, .028, .029)));
    target.lerp(blush, .14 * field(x, y, 0, -.052, .047, .030));
    const arch = Math.max(0, 1 - (x / sculpt.mouthWidth) ** 2), seam = sculpt.mouthSeam(x);
    target.lerp(lipColor, arch ** .48 * Math.exp(-(((y - seam) / .014) ** 2)) * .91);
    // Pigment in the existing common lip border keeps a pressed, closed mouth
    // readable. It is part of the skin vertices, not a floating line or wire.
    target.lerp(seamColor, (child ? .70 : .68) * arch ** .28 * Math.exp(-(((y - seam) / .0040) ** 2)));
    // Continuous wet margin, warm fleshy return and soft supratarsal crease
    // occupy separate rows of the same skin. All three follow the actual lid.
    for (const side of [-1, 1]) {
      const dx = Math.abs(x - side * sculpt.eyeX), upper = y >= sculpt.eyeY;
      const lidY = sculpt.eyeY + (upper ? sculpt.top : -sculpt.bottom) * sculpt.eyeArch(x, side);
      const taper = smooth((sculpt.eyeWidth - dx) / .014);
      const detail = familyLidDetail(Math.abs(y - lidY), upper, taper);
      target.lerp(lidWarmth, detail.warmth).lerp(lidColor, detail.contact + detail.crease);
    }
    return target;
  };
  const xs = Array.from({ length: 97 }, (_, i) => (i / 96 * 2 - 1) * sculpt.rx);
  for (const x of [-sculpt.mouthWidth, sculpt.mouthWidth, -sculpt.eyeX - sculpt.eyeWidth, -sculpt.eyeX + sculpt.eyeWidth, sculpt.eyeX - sculpt.eyeWidth, sculpt.eyeX + sculpt.eyeWidth]) xs.push(x);
  xs.sort((a, b) => a - b);
  // The orbital rings are spaced from the new aperture, rather than keeping
  // the former .083 row inside a taller opening. There is room for the lid
  // hood, fleshy brow and forehead to deform without reversing their order.
  const hoodY = sculpt.eyeY + sculpt.top + .024;
  const anchors = [-sculpt.lower, -.248, -.211, -.177, -.155, -.136, -.136, -.115, -.089, -.060, -.036, sculpt.eyeY, sculpt.eyeY, hoodY, hoodY + .030, .158, .205, .249, sculpt.ry];
  const rows: { a: number; b: number; t: number; edge?: 'mouthLower' | 'mouthUpper' | 'eyeLower' | 'eyeUpper' }[] = [];
  for (let a = 0; a < anchors.length - 1; a++) {
    // Concentrate topology where a rounded lid actually turns. Mouth topology
    // retains its established jaw/commissure spacing through the largest pose.
    const steps = a === 10 ? [0, .30, .55, .72, .84, .92, .97]
      : a === 12 ? [0, .04, .10, .20, .35, .55, .78]
      : Array.from({ length: a === 5 || a === 11 ? 1 : 4 }, (_, j) => j / (a === 5 || a === 11 ? 1 : 4));
    for (const t of steps) rows.push({ a, b: a + 1, t, edge: t === 0 ? ({ 5: 'mouthLower', 6: 'mouthUpper', 11: 'eyeLower', 12: 'eyeUpper' } as const)[a as 5 | 6 | 11 | 12] : undefined });
  }
  rows.push({ a: anchors.length - 1, b: anchors.length - 1, t: 0 });
  const anchorY = (a: number, x: number) => {
    if (a === 5 || a === 6) return sculpt.mouthSeam(x);
    if (a === 10 || a === 11 || a === 12) {
      const arch = Math.max(sculpt.eyeArch(x, -1), sculpt.eyeArch(x, 1));
      return sculpt.eyeY + (a === 12 ? sculpt.top : -sculpt.bottom) * arch - (a === 10 ? .017 : 0);
    }
    return anchors[a];
  };
  type Vertex = { x: number; y: number; z: number; back: boolean; edge?: typeof rows[number]['edge']; row: number; column: number };
  const vertices: Vertex[] = [], data: number[] = [], colors: number[] = [], uv: number[] = [];
  const grids: number[][][] = [[], []];
  // The rear cranium has no expressive orifices. It keeps broad silhouette
  // rings but uses a quarter of the horizontal spans of the facial mask.
  const backColumns = xs.map((_, i) => i).filter(i => i % 4 === 0 || i === xs.length - 1);
  const indices: number[] = [], bodyIndices: number[] = [], lidIndices: number[][] = [[], []], lipIndices: number[][] = [[], []];
  for (let back = 0; back <= 1; back++) for (let row = 0; row < rows.length; row++) {
    const ids: number[] = []; grids[back].push(ids); const definition = rows[row];
    const columns = back ? backColumns : xs.map((_, i) => i);
    for (const column of columns) {
      const logicalX = xs[column], y = THREE.MathUtils.lerp(anchorY(definition.a, logicalX), anchorY(definition.b, logicalX), definition.t);
      const crown = smooth((y - .15) / .07), chin = smooth((-y - .17) / .07);
      const x = familySurfaceX(logicalX, sculpt.rx, sculpt.width(y), Math.max(crown, chin));
      // An oral/orbital incision joins back into the same vertex at its corner.
      const previous = row > 0 ? rows[row - 1] : undefined;
      const closedPair = !back && previous && ((previous.edge === 'mouthLower' && definition.edge === 'mouthUpper' && Math.abs(logicalX) >= sculpt.mouthWidth - 1e-8) || (previous.edge === 'eyeLower' && definition.edge === 'eyeUpper' && Math.abs(Math.abs(logicalX) - sculpt.eyeX) >= sculpt.eyeWidth - 1e-8));
      if (closedPair) { ids.push(grids[back][row - 1][column]); continue; }
      if (back && (column === 0 || column === xs.length - 1)) { ids.push(grids[0][row][column]); continue; }
      const z = back ? -sculpt.depth(y) * Math.sqrt(Math.max(0, 1 - (logicalX / sculpt.rx) ** 2)) : sculpt.restSurface(x, y);
      const index = vertices.length; ids.push(index); vertices.push({ x, y, z, back: Boolean(back), edge: back ? undefined : definition.edge, row, column });
      data.push(x, y, z); skinAt(x, y, color); colors.push(color.r, color.g, color.b); uv.push(column / (xs.length - 1), row / (rows.length - 1));
    }
  }
  for (let back = 0; back <= 1; back++) for (let row = 0; row < rows.length - 1; row++) for (let col = 0; col < (back ? backColumns.length : xs.length) - 1; col++) {
    const firstColumn = back ? backColumns[col] : col, nextColumn = back ? backColumns[col + 1] : col + 1;
    const x = (xs[firstColumn] + xs[nextColumn]) / 2, edge = rows[row].edge;
    if (!back && ((edge === 'mouthLower' && Math.abs(x) < sculpt.mouthWidth) || (edge === 'eyeLower' && Math.abs(Math.abs(x) - sculpt.eyeX) < sculpt.eyeWidth))) continue;
    const a = grids[back][row][col], b = grids[back][row][col + 1], c = grids[back][row + 1][col], d = grids[back][row + 1][col + 1];
    const triangle = back ? [a, c, b, b, c, d] : [a, b, c, b, d, c];
    indices.push(...triangle);
    const lid = !back && rows[row].a >= 12 && rows[row].a < 13 && Math.abs(Math.abs(x) - sculpt.eyeX) < sculpt.eyeWidth + .026;
    const lipPatch = !back && ((rows[row].a === 4 && Math.abs(x) < sculpt.mouthWidth + .018) || (rows[row].a === 6 && Math.abs(x) < sculpt.mouthWidth + .018));
    (lid ? lidIndices[x < 0 ? 0 : 1] : lipPatch ? lipIndices[rows[row].a === 4 ? 0 : 1] : bodyIndices).push(...triangle);
  }
  const master = new THREE.BufferGeometry();
  master.setAttribute('position', new THREE.Float32BufferAttribute(data, 3).setUsage(THREE.DynamicDrawUsage)); master.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); master.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); master.setIndex(indices); master.computeVertexNormals();
  const patch = (index: number[]) => { const geometry = new THREE.BufferGeometry(); for (const [name, attribute] of Object.entries(master.attributes)) geometry.setAttribute(name, attribute); geometry.setIndex(index); return geometry; };
  const head = mesh(group, patch(bodyIndices), material, 'Continuous softly colored cheek, jaw and chin sculpture');
  head.userData.anatomy = 'Connected brow, orbit, cheek, muzzle, lips, jaw and chin';
  // Shared color/normal buffers keep the border continuous, while the authored
  // lip material supplies its softer dielectric response instead of dry clay.
  const lipMaterial = familySkinResponse(lip.clone(), .70); lipMaterial.color.set('#ffffff'); lipMaterial.vertexColors = true;
  mesh(group, patch(lipIndices[0]), lipMaterial, 'Lower lip softly returning into the cheek');
  mesh(group, patch(lipIndices[1]), lipMaterial, 'Upper lip softly returning into the philtrum');
  const eyes: { group: THREE.Group; gaze: THREE.Texture; side: number; x: number; brow: THREE.BufferGeometry; browBase: Float32Array; lidOcclusion: THREE.Vector2[] }[] = [];
  for (const [i, side] of [-1, 1].entries()) {
    const eye = new THREE.Group(); eye.name = 'Eye set into continuous cheek'; eye.position.set(side * sculpt.eyeX, sculpt.eyeY, sculpt.globeZ); group.add(eye);
    const globe = new THREE.Group(); globe.name = 'Retained spherical eyeball'; eye.add(globe);
    // A complete retained sphere has no competing cut boundary at oblique
    // story views. Its anterior pole sits within the facial plane; only the
    // actual continuous skin aperture determines which part can be seen.
    const eyeGeometry = new THREE.SphereGeometry(sculpt.eyeRadius, 64, 48);
    eyeGeometry.translate(side * (sculpt.globeCenterX - sculpt.eyeX), sculpt.globeCenterY - sculpt.eyeY, 0);
    const ocular = eyeGeometry.attributes.position, ocularUV = eyeGeometry.attributes.uv;
    for (let vertex = 0; vertex < ocular.count; vertex++) ocularUV.setXY(vertex, .5 + ocular.getX(vertex) / ocularScale, .5 + ocular.getY(vertex) / ocularScale);
    // The painted sclera already owns its warm tint. A neutral multiplier and
    // restrained wet response keep its dark iris clear under the room's key.
    const gaze = familyEyeTexture(child), eyeMaterial = materials.eye.clone(); eyeMaterial.map = gaze; eyeMaterial.color.set('#ffffff'); eyeMaterial.roughness = .28; eyeMaterial.specularIntensity = .30; eyeMaterial.clearcoat = .12; eyeMaterial.clearcoatRoughness = .24;
    const sphere = mesh(globe, eyeGeometry, eyeMaterial, 'Almond sclera following the face'); sphere.castShadow = false; sphere.receiveShadow = false;
    // The eye excludes coarse scene shadows. Restore only the soft occlusion
    // from its own actual upper hood, in face coordinates: painting it in the
    // gaze texture would drag a false dark patch around with the iris.
    const lidOcclusion = Array.from({ length: 9 }, (_, n) => {
      const p = sculpt.lidBorder(side * sculpt.eyeX + (n / 8 * 2 - 1) * sculpt.eyeWidth, true, side);
      return new THREE.Vector2(p[0], p[1]);
    });
    const eyeToFace = new THREE.Matrix4(), inverseFace = new THREE.Matrix4();
    eyeMaterial.userData.homeLidOcclusion = { points: lidOcclusion, eyeToFace };
    eyeMaterial.onBeforeCompile = shader => {
      shader.uniforms.familyUpperLid = { value: lidOcclusion };
      shader.uniforms.familyEyeToFace = { value: eyeToFace };
      shader.uniforms.familyEyeSide = { value: side };
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 familyEyeToFace;\nvarying vec2 familyEyePoint;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfamilyEyePoint = (familyEyeToFace * vec4(transformed, 1.0)).xy;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 familyUpperLid[9];\nuniform float familyEyeSide;\nvarying vec2 familyEyePoint;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          float familyHoodY = familyUpperLid[0].y;
          float familyHoodSlope = 0.0;
          for (int lidSection = 0; lidSection < 8; lidSection++) {
            vec2 a = familyUpperLid[lidSection], b = familyUpperLid[lidSection + 1];
            float sectionWidth = max(0.0001, b.x - a.x);
            float section = clamp((familyEyePoint.x - a.x) / sectionWidth, 0.0, 1.0);
            familyHoodY = mix(familyHoodY, b.y, section);
            if (familyEyePoint.x >= a.x && familyEyePoint.x <= b.x) familyHoodSlope = (b.y - a.y) / sectionWidth;
          }
          float familyHoodDistance = (familyHoodY - familyEyePoint.y) / sqrt(1.0 + familyHoodSlope * familyHoodSlope);
          float familyHoodShade = 1.0 - smoothstep(0.0, 0.016, familyHoodDistance);
          float familyEyeMiddle = (familyUpperLid[0].x + familyUpperLid[8].x) * 0.5;
          float familyTemporal = familyEyeSide * (familyEyePoint.x - familyEyeMiddle) / max(0.0001, (familyUpperLid[8].x - familyUpperLid[0].x) * 0.5);
          familyHoodShade *= smoothstep(-1.0, -0.25, familyTemporal);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.67, 0.57, 0.51), familyHoodShade);
        `);
    };
    eyeMaterial.customProgramCacheKey = () => 'home-family-upper-lid-occlusion-v1';
    sphere.onBeforeRender = () => { inverseFace.copy(group.matrixWorld).invert(); eyeToFace.multiplyMatrices(inverseFace, sphere.matrixWorld); };
    const upper = mesh(eye, patch(lidIndices[i]), material, 'Upper lid plane blending into brow'); upper.position.copy(eye.position).multiplyScalar(-1); upper.castShadow = false;
    // Eyebrow ribbon follows the same fleshy brow deformation, including inner
    // rise and outer lowering. It never rotates as a rigid floating sausage.
    const browData: number[] = [], browIndex: number[] = [];
    for (let row = 0; row <= 1; row++) for (let col = 0; col <= 32; col++) {
      const t = col / 32, x = side * sculpt.eyeX + (t * 2 - 1) * .060, nasal = side < 0 ? t : 1 - t;
      // The child's low asymmetric forelock receives a softer nasal return.
      // Its brow keeps the broad outer mass and full width, while this inner
      // tail follows lower forehead skin instead of passing beneath the lock.
      const forelockReturn = child && side < 0 ? smooth((t - .45) / .55) : 0;
      const y = sculpt.browY + .012 * Math.sin(t * Math.PI) - .012 * forelockReturn
        + (row * 2 - 1) * (child ? .0092 : .0098) * (.50 + .68 * nasal) * (1 - .25 * forelockReturn) * Math.sin(t * Math.PI) ** .55;
      browData.push(x, y, sculpt.restSurface(x, y) + .0050);
      if (!row && col < 32) { const n = col; browIndex.push(n, n + 1, n + 33, n + 1, n + 34, n + 33); }
    }
    const brow = new THREE.BufferGeometry(); brow.setAttribute('position', new THREE.Float32BufferAttribute(browData, 3).setUsage(THREE.DynamicDrawUsage)); brow.setIndex(browIndex); brow.computeVertexNormals();
    const browMaterial = (child ? materials.childHair : materials.parentHair).clone();
    browMaterial.bumpMap = null; browMaterial.bumpScale = 0; browMaterial.roughness = .90; browMaterial.specularIntensity = .04; browMaterial.sheen = 0; browMaterial.anisotropy = 0; browMaterial.clearcoat = 0;
    const eyebrow = mesh(group, brow, browMaterial, 'Tapered sculpted eyebrow'); eyebrow.castShadow = false;
    eyes.push({ group: eye, gaze, side, x: side * sculpt.eyeX, brow, browBase: new Float32Array(browData), lidOcclusion });
  }
  // A recessed oral lining fills the real opening, with shared upper/lower
  // boundary functions. Eight retained rows preserve a rounded dark interior.
  const cavityData = new Float32Array(9 * 49 * 3), cavityIndex: number[] = [];
  for (let row = 0; row < 8; row++) for (let col = 0; col < 48; col++) { const n = row * 49 + col; cavityIndex.push(n, n + 1, n + 49, n + 1, n + 50, n + 49); }
  const cavityGeometry = new THREE.BufferGeometry(); cavityGeometry.setAttribute('position', new THREE.BufferAttribute(cavityData, 3).setUsage(THREE.DynamicDrawUsage)); cavityGeometry.setIndex(cavityIndex);
  const cavityMaterial = materials.mouth.clone(); cavityMaterial.side = THREE.DoubleSide;
  const cavity = mesh(group, cavityGeometry, cavityMaterial, 'Small changing smile aperture'); cavity.castShadow = false;
  const teethGeometry = new THREE.PlaneGeometry(.083, .0065, 24, 1); (teethGeometry.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  const teeth = mesh(group, teethGeometry, materials.teeth, 'A glimpse of the upper teeth'); teeth.castShadow = false;
  const positions = master.attributes.position as THREE.BufferAttribute;
  const bindings = vertices.map(v => sculpt.bind(v.x, v.y, v.z, !v.back));
  const eyeWeights = new Float32Array(vertices.length), eyeUpper = new Uint8Array(vertices.length);
  const eyeBorders = xs.map(x => {
    const side = x < 0 ? -1 : 1, arch = sculpt.eyeArch(x, side);
    return [false, true].map(upper => {
      const y = sculpt.eyeY + (upper ? sculpt.top : -sculpt.bottom) * arch;
      return sculpt.bind(x, y, sculpt.globeSurface(x, y, side) + sculpt.rimClearance);
    });
  });
  for (let i = 0; i < vertices.length; i++) {
    const v = vertices[i], x = xs[v.column];
    if (v.back || Math.abs(Math.abs(x) - sculpt.eyeX) >= sculpt.eyeWidth + .02) continue;
    const upper = v.y >= sculpt.eyeY, border = eyeBorders[v.column][upper ? 1 : 0];
    eyeUpper[i] = upper ? 1 : 0;
    eyeWeights[i] = Math.exp(-(((v.y - border.y) / (upper ? .029 : .023)) ** 2)) * smooth((sculpt.eyeWidth + .020 - Math.abs(x - (x < 0 ? -1 : 1) * sculpt.eyeX)) / .020);
  }
  const browBindings = eyes.map(eye => Array.from({ length: eye.browBase.length / 3 }, (_, i) => sculpt.bind(eye.browBase[i * 3], eye.browBase[i * 3 + 1], eye.browBase[i * 3 + 2])));
  const pair = (): [Point, Point] => [[0, 0, 0], [0, 0, 0]];
  const eyeRims = xs.map(pair), eyeDeltas = xs.map(pair), mouthColumns = xs.map(pair);
  const activeEyeColumns = xs.map((_, i) => i).filter(i => Math.abs(Math.abs(xs[i]) - sculpt.eyeX) < sculpt.eyeWidth + .02);
  const activeMouthColumns = xs.map((_, i) => i).filter(i => Math.abs(xs[i]) < sculpt.mouthWidth + .014);
  const oralBorders = Array.from({ length: 49 }, pair), toothBorders = Array.from({ length: 25 }, (): Point => [0, 0, 0]);
  const browBorders = browBindings.map(bindings => bindings.slice(0, 33).map(binding => {
    const side = binding.x < 0 ? -1 : 1, arch = sculpt.eyeArch(binding.x, side), y = sculpt.eyeY + sculpt.top * arch;
    return { x: binding.x, side, y, rest: sculpt.bind(binding.x, y, sculpt.globeSurface(binding.x, y, side) + sculpt.rimClearance) };
  }));
  const browWeights = browBindings.map((bindings, eye) => bindings.map((binding, i) => {
    const border = browBorders[eye][i % 33], distance = Math.abs(binding.y - border.y);
    return Math.exp(-((distance / .029) ** 2)) * smooth((sculpt.eyeWidth + .020 - Math.abs(binding.x - border.side * sculpt.eyeX)) / .020);
  }));
  const browDeltas = browBorders.map(borders => borders.map((): Point => [0, 0, 0]));
  const coverOrbit = (p: Point, clearance = .0027) => {
    const side = p[0] < 0 ? -1 : 1, dx = p[0] - side * sculpt.eyeX, dy = p[1] - sculpt.eyeY;
    const verticalBand = dy >= 0 ? sculpt.top + .036 : sculpt.bottom + .034;
    const weight = smooth((sculpt.eyeWidth + .090 - Math.abs(dx)) / .016) * smooth((verticalBand - Math.abs(dy)) / .018);
    const sphereX = p[0] - side * sculpt.globeCenterX, sphereY = p[1] - sculpt.globeCenterY;
    const radiusSquared = sculpt.eyeRadius ** 2 - sphereX * sphereX - sphereY * sphereY;
    if (weight > 0 && radiusSquared > .0001) {
      const target = sculpt.globeZ + Math.sqrt(radiusSquared) + clearance, difference = target - p[2];
      // A C1 positive blend has no hard sphere/sculpt branch crease. Its band
      // ends well inside the sphere's radial singularity and away from cheeks.
      p[2] += .5 * (difference + Math.sqrt(difference * difference + .000004)) * weight;
    }
  };
  const point: Point = [0, 0, 0];
  let lastExpression = '';
  const apply = (pose: FacePerformance) => {
    for (const eye of eyes) { const gx = clamp(pose.gaze[0], -.018, .018), gy = clamp(pose.gaze[1], -.010, .010); eye.gaze.offset.set(-gx / ocularScale, -gy / ocularScale); eye.gaze.updateMatrix(); }
    const signature = JSON.stringify([pose.smile, pose.worry, pose.aperture, pose.lids, pose.blink, pose.jawOpen, pose.cheekRaise, pose.lipPress, pose.mouthCorners, pose.browInner, pose.browOuter]);
    if (signature === lastExpression) return; lastExpression = signature; sculpt.set(pose);
    for (const eye of eyes) for (let n = 0; n < eye.lidOcclusion.length; n++) {
      const p = sculpt.lidBorder(eye.x + (n / 8 * 2 - 1) * sculpt.eyeWidth, true, eye.side);
      eye.lidOcclusion[n].set(p[0], p[1]);
    }
    for (const column of activeEyeColumns) for (const upper of [false, true]) {
      const slot = upper ? 1 : 0, x = xs[column], border = sculpt.lidBorder(x, upper, x < 0 ? -1 : 1);
      const rest = sculpt.applyBound(eyeBorders[column][slot], point), rim = eyeRims[column][slot], delta = eyeDeltas[column][slot];
      for (let axis = 0; axis < 3; axis++) { rim[axis] = border[axis]; delta[axis] = border[axis] - rest[axis]; }
    }
    for (const column of activeMouthColumns) for (const upper of [false, true]) {
      const border = sculpt.mouthBorder(xs[column], upper), retained = mouthColumns[column][upper ? 1 : 0];
      for (let axis = 0; axis < 3; axis++) retained[axis] = border[axis];
    }
    for (let i = 0; i < vertices.length; i++) {
      const v = vertices[i], p = sculpt.applyBound(bindings[i], point);
      const logicalX = xs[v.column];
      if (!v.back) {
        if (v.edge === 'mouthLower' || v.edge === 'mouthUpper') {
          const mouth = mouthColumns[v.column][v.edge === 'mouthUpper' ? 1 : 0], weight = smooth((sculpt.mouthWidth + .014 - Math.abs(logicalX)) / .014);
          for (let axis = 0; axis < 3; axis++) p[axis] = THREE.MathUtils.lerp(p[axis], mouth[axis], weight);
        }
        // Neighboring skin rings blend smoothly into the moving margin. This
        // moves the cheek and brow hood with the lid, preserving a continuous
        // surface instead of sliding an independent patch across fixed skin.
        if (eyeWeights[i] > .00001) {
          const delta = eyeDeltas[v.column][eyeUpper[i]], weight = eyeWeights[i];
          p[0] += delta[0] * weight; p[1] += delta[1] * weight; p[2] += delta[2] * weight;
        }
        const side = logicalX < 0 ? -1 : 1;
        if ((v.edge === 'eyeUpper' || v.edge === 'eyeLower') && Math.abs(logicalX - side * sculpt.eyeX) <= sculpt.eyeWidth + 1e-8) {
          const rim = eyeRims[v.column][v.edge === 'eyeUpper' ? 1 : 0];
          p[0] = rim[0]; p[1] = rim[1]; p[2] = rim[2];
        } else {
          coverOrbit(p);
          if (eyeWeights[i] > .00001) {
            const upper = Boolean(eyeUpper[i]), border = eyeBorders[v.column][upper ? 1 : 0];
            const taper = smooth((sculpt.eyeWidth - Math.abs(logicalX - side * sculpt.eyeX)) / .014);
            p[2] += familyLidDetail(Math.abs(v.y - border.y), upper, taper).lift;
          }
        }
      }
      positions.setXYZ(i, ...p);
    }
    positions.needsUpdate = true; updateDeformedNormals(master);
    for (const [eyeIndex, eye] of eyes.entries()) {
      const p = eye.brow.attributes.position;
      for (let column = 0; column < browBorders[eyeIndex].length; column++) {
        const source = browBorders[eyeIndex][column], border = sculpt.lidBorder(source.x, true, source.side);
        const rest = sculpt.applyBound(source.rest, point), delta = browDeltas[eyeIndex][column];
        for (let axis = 0; axis < 3; axis++) delta[axis] = border[axis] - rest[axis];
      }
      for (let i = 0; i < p.count; i++) {
        const q = sculpt.applyBound(browBindings[eyeIndex][i], point), delta = browDeltas[eyeIndex][i % 33], weight = browWeights[eyeIndex][i];
        q[0] += delta[0] * weight; q[1] += delta[1] * weight; q[2] += delta[2] * weight;
        coverOrbit(q, .0077);
        p.setXYZ(i, ...q);
      }
      p.needsUpdate = true; updateDeformedNormals(eye.brow);
    }
    const oral = cavityGeometry.attributes.position;
    for (let col = 0; col <= 48; col++) for (const upper of [true, false]) {
      const x = (col / 48 * 2 - 1) * sculpt.mouthWidth, border = sculpt.mouthBorder(x, upper), retained = oralBorders[col][upper ? 0 : 1];
      for (let axis = 0; axis < 3; axis++) retained[axis] = border[axis];
    }
    for (let row = 0; row <= 8; row++) for (let col = 0; col <= 48; col++) {
      const x = (col / 48 * 2 - 1) * sculpt.mouthWidth, s = row / 8, [upper, lower] = oralBorders[col];
      oral.setXYZ(row * 49 + col, THREE.MathUtils.lerp(upper[0], lower[0], s), THREE.MathUtils.lerp(upper[1], lower[1], s), THREE.MathUtils.lerp(upper[2], lower[2], s) - .0012 - .026 * Math.sin(s * Math.PI) * Math.max(0, 1 - (x / sculpt.mouthWidth) ** 2));
    }
    oral.needsUpdate = true; updateDeformedNormals(cavityGeometry);
    const tooth = teethGeometry.attributes.position;
    for (let col = 0; col <= 24; col++) {
      const border = sculpt.mouthBorder((col / 24 * 2 - 1) * .0415, true), retained = toothBorders[col];
      for (let axis = 0; axis < 3; axis++) retained[axis] = border[axis];
    }
    for (let row = 0; row <= 1; row++) for (let col = 0; col <= 24; col++) { const t = col / 24 * 2 - 1, p = toothBorders[col]; tooth.setXYZ(row * 25 + col, p[0], p[1] - .0015 - row * .0055 * (1 - t * t), p[2] - .003); }
    tooth.needsUpdate = true; updateDeformedNormals(teethGeometry);
    cavity.visible = oral.getY(24) - oral.getY(8 * 49 + 24) > .000001;
    teeth.visible = pose.aperture > .18 && pose.smile > .35 && pose.worry < .45;
  };
  // Retained anatomical metadata lets the common-target gaze solver work in
  // the actual face frame without changing the skin-owned orbital aperture.
  const gazeEyes = eyes.map(eye => ({ group: eye.group, gaze: eye.gaze,
    globe: eye.group.getObjectByName('Retained spherical eyeball') as THREE.Group,
    sphere: eye.group.getObjectByName('Almond sclera following the face') as THREE.Mesh<THREE.SphereGeometry, THREE.MeshPhysicalMaterial>,
    center: new THREE.Vector3(eye.side * sculpt.globeCenterX, sculpt.globeCenterY, sculpt.globeZ),
    radius: sculpt.eyeRadius, ocularScale, irisRadius: ocularScale * familyEyeIrisRadius(child) }));
  return { pose: apply, sculpt, master, eyes: gazeEyes as readonly typeof gazeEyes[number][] };
}
