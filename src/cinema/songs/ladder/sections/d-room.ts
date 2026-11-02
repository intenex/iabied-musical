import * as THREE from 'three';
import { LD_U, LD_GLSL } from '../../../heroes/ld-neon.ts';

/**
 * THE WORLD LAB's top floor behind its two window bays (builder D; internal to d-lab.ts › LabWindow), drawn by
 * INTERIOR MAPPING: a plane at the facade whose shader traces each view ray into a box room and the furniture in it
 * (ray against boxes, so it has real parallax and real sides seen off-axis), lit by the room's own lights and THE
 * NIGHT's (so the neon hung in the window tints it). Sweep 7: it was one flat grey-green wall behind the signs.
 *
 *   kind 0  bay A, "It doesn't matter who's in charge": the BOARDROOM. A long dark table under a slim warm pendant,
 *           high-backed chairs on both sides (the near row's backs to us), wood panelling, and on the back wall the
 *           old bosses' portraits either side of a PALE PATCH and a bare hook where the last one hung (under new
 *           management: the face changes, the room doesn't)
 *   kind 1  bay B, "Nobody alive knows how to tame the blast": the LAB FLOOR after hours. A bench of screens facing
 *           the glass (a training curve, code), a row of server racks along the back with their status lights, the
 *           far ceiling lights still on, a whiteboard of diagrams on the side wall, the door to a lit corridor under
 *           its green EXIT sign
 *
 * Room coordinates (the plane's local space): x across the opening, y up (the opening is centred on 0), z = 0 at the
 * facade and negative into the room.
 */
export interface LabRoomOpts {
  kind: 0 | 1;
  /** the glass opening (m) */
  w: number;
  h: number;
  /** the room's depth (m) */
  depth: number;
  /** the floor below the sill and the ceiling above the head of the opening (m) */
  sillH: number;
  headH: number;
  /** the room runs this far past each side of the opening (m): its side walls show only deep in, off-axis */
  side: number;
}

const ROOM_FRAG = /* glsl */ `
  ${LD_GLSL}
  uniform vec4 uRoom;      // half-width, floor y, ceiling y, depth (room coords)
  uniform float uKind;     // 0: the boardroom (bay A), 1: the lab floor (bay B)
  uniform vec4 uLev;       // the ceiling lights, the boardroom's pendant, the screens and racks' lights, the corridor
  uniform float uK;        // the master level (LabWindow.update's bulb)
  uniform float uTime;
  uniform mat4 uInv;       // world → local
  uniform mat4 uModel;     // local → world (the fragment stage has no modelMatrix)
  varying vec3 vW; varying vec3 vL;

  float rh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float rect(vec2 p, vec2 c, vec2 hs, float soft){ vec2 q = abs(p - c) - hs; return smoothstep(soft, -soft, max(q.x, q.y)); }

  // the nearest hit so far: distance, normal, albedo, roughness, which thing (ids below)
  float T_; vec3 N_; vec3 A_; float R_; float ID_;
  void box(vec3 ro, vec3 rd, vec3 inv, vec3 b0, vec3 b1, vec3 alb, float rough, float id){
    vec3 t0 = (b0 - ro) * inv, t1 = (b1 - ro) * inv;
    vec3 tn = min(t0, t1), tf = max(t0, t1);
    float ta = max(max(tn.x, tn.y), tn.z), tb = min(min(tf.x, tf.y), tf.z);
    if(tb > ta && ta > 0.0 && ta < T_){
      T_ = ta; A_ = alb; R_ = rough; ID_ = id;
      N_ = ta == tn.x ? vec3(-sign(rd.x), 0.0, 0.0) : ta == tn.y ? vec3(0.0, -sign(rd.y), 0.0) : vec3(0.0, 0.0, -sign(rd.z));
    }
  }

  // the ceiling lights: a 2 x 3 grid of troffers (columns at x = ±TX, rows from TZ0 every TDZ in)
  const float TX = 1.5; const float TZ0 = 1.5; const float TDZ = 2.4;
  const vec3 TROF_C = vec3(0.86, 0.95, 1.0);
  const vec3 WARM_C = vec3(1.0, 0.74, 0.46);
  // the boardroom's three drum pendants: the first's x, the spacing, how far the shades hang below the ceiling
  const float PEND_X0 = -1.5; const float PEND_DX = 1.5; const float PEND_DROP = 0.8;
  float trofOn(int row){ return uKind > 0.5 ? (row == 0 ? 0.0 : 1.0) : 0.0; }

  // the room's own light at p (normal n): the lit troffers (thrown down), the pendant (bay A), the screens' glow
  vec3 roomLight(vec3 p, vec3 n){
    float yC = uRoom.z, yF = uRoom.y;
    vec3 E = vec3(0.0);
    for(int i = 0; i < 3; i++){
      float on = trofOn(i);
      if(on <= 0.0) continue;
      for(int j = 0; j < 2; j++){
        vec3 lp = vec3(j == 0 ? -TX : TX, yC - 0.08, -TZ0 - float(i) * TDZ);
        vec3 L = lp - p; float r2 = dot(L, L) + 0.25; vec3 l = L * inversesqrt(r2);
        E += TROF_C * on * uLev.x * (0.25 + 0.75 * max(l.y, 0.0)) * max(dot(n, l), 0.0) / r2;
      }
    }
    if(uKind < 0.5){
      for(int k = 0; k < 3; k++){
        vec3 lp = vec3(PEND_X0 + PEND_DX * float(k), yC - PEND_DROP - 0.25, -3.7);
        vec3 L = lp - p; float r2 = dot(L, L) + 0.15; vec3 l = L * inversesqrt(r2);
        E += WARM_C * uLev.y * (0.45 + 0.55 * max(l.y, 0.0)) * max(dot(n, l), 0.0) / r2;
      }
    } else {
      vec3 lp = vec3(0.0, yF + 1.05, -1.75);
      vec3 L = lp - p; float r2 = dot(L, L) + 0.4; vec3 l = L * inversesqrt(r2);
      E += vec3(0.55, 0.7, 1.0) * uLev.z * 0.6 * max(l.z, 0.0) * max(dot(n, l), 0.0) / r2;
    }
    return E * uK;
  }

  void main(){
    vec3 camL = (uInv * vec4(cameraPosition, 1.0)).xyz;
    vec3 rd = normalize(vL - camL);
    vec3 ro = vL;
    float hx = uRoom.x, yF = uRoom.y, yC = uRoom.z, D = uRoom.w;
    bool lab = uKind > 0.5;
    // the shell: 1 back wall, 2 ceiling, 3 floor, 4 a side wall
    float tx = ((rd.x > 0.0 ? hx : -hx) - ro.x) / rd.x;
    float ty = ((rd.y > 0.0 ? yC : yF) - ro.y) / rd.y;
    float tz = (-D - ro.z) / min(rd.z, -1e-4);
    T_ = min(tx, min(ty, tz));
    if(T_ == tz){ ID_ = 1.0; N_ = vec3(0.0, 0.0, 1.0); }
    else if(T_ == ty){ ID_ = rd.y > 0.0 ? 2.0 : 3.0; N_ = vec3(0.0, rd.y > 0.0 ? -1.0 : 1.0, 0.0); }
    else { ID_ = 4.0; N_ = vec3(rd.x > 0.0 ? -1.0 : 1.0, 0.0, 0.0); }
    A_ = vec3(0.3); R_ = 0.85;
    vec3 inv = 1.0 / rd;
    if(lab){
      // four tall server racks against the back wall's right half (the camera stands right of the bay and looks
      // left, so that is what shows beside the Nixie, under the APPLICANTS plate)
      box(ro, rd, inv, vec3(-0.6, yF, -D), vec3(1.8, yF + 2.2, -D + 1.0), vec3(0.03, 0.032, 0.036), 0.4, 10.0);
      // the bench under the glass and its screens, facing the glass (only their tops clear the sill)
      box(ro, rd, inv, vec3(-2.7, yF + 0.7, -2.4), vec3(2.7, yF + 0.74, -1.55), vec3(0.32, 0.3, 0.27), 0.5, 11.0);
      for(int i = 0; i < 5; i++){
        float x = -2.1 + float(i) * 1.05 + (rh(vec2(float(i), 3.0)) - 0.5) * 0.24;
        box(ro, rd, inv, vec3(x - 0.29, yF + 0.88, -2.02), vec3(x + 0.29, yF + 1.22, -1.98), vec3(0.015), 0.3, 20.0 + float(i));
      }
    } else {
      // the boardroom table, the high-backed chairs either side (backs 0.77 m tall), the slim pendant over the table
      box(ro, rd, inv, vec3(-2.3, yF + 0.71, -4.75), vec3(2.3, yF + 0.76, -2.65), vec3(0.06, 0.032, 0.018), 0.22, 30.0);
      for(int i = 0; i < 5; i++){
        float x = -1.8 + float(i) * 0.9;
        float j = (rh(vec2(float(i), 7.0)) - 0.5) * 0.12;
        box(ro, rd, inv, vec3(x - 0.27 + j, yF + 0.45, -2.42), vec3(x + 0.27 + j, yF + 1.22, -2.32), vec3(0.035, 0.022, 0.016), 0.4, 31.0);
        box(ro, rd, inv, vec3(x - 0.27 - j, yF + 0.45, -5.12), vec3(x + 0.27 - j, yF + 1.22, -5.02), vec3(0.035, 0.022, 0.016), 0.4, 31.0);
      }
      for(int k = 0; k < 3; k++){
        float x = PEND_X0 + PEND_DX * float(k);
        box(ro, rd, inv, vec3(x - 0.22, yC - PEND_DROP - 0.16, -3.92), vec3(x + 0.22, yC - PEND_DROP, -3.48), vec3(0.3, 0.22, 0.15), 0.5, 32.0);
        box(ro, rd, inv, vec3(x - 0.006, yC - PEND_DROP, -3.706), vec3(x + 0.006, yC, -3.694), vec3(0.03), 0.3, 33.0);
      }
    }
    vec3 h = ro + rd * T_;
    vec3 n = N_; vec3 alb = A_; vec3 emit = vec3(0.0);
    float id = ID_;
    if(id == 1.0 || id == 4.0){
      // walls: x along the wall (the back wall's x; a side wall's depth), y up from the floor
      vec2 q = vec2(id == 1.0 ? h.x : h.z, h.y - yF);
      if(!lab){
        // wood panelling: boards 0.32 m wide, their grain and seams, a dado rail
        float b = floor(q.x / 0.32);
        alb = vec3(0.13, 0.072, 0.04) * (0.85 + 0.3 * rh(vec2(b, 1.0))) * (0.94 + 0.06 * sin(q.y * 23.0 + rh(vec2(b, 2.0)) * 40.0));
        alb *= 1.0 - 0.5 * smoothstep(0.008, 0.0, (0.5 - abs(fract(q.x / 0.32) - 0.5)) * 0.32);
        alb *= 1.0 - 0.35 * rect(q, vec2(q.x, 0.95), vec2(9.0, 0.025), 0.004);
        if(id == 1.0){
          // the old bosses either side; between them the pale patch and the bare hook where the last one hung
          for(int k = 0; k < 2; k++){
            vec2 c = vec2(k == 0 ? -3.0 : 0.2, 1.9);
            float fr = rect(q, c, vec2(0.36, 0.46), 0.006);
            float cv = rect(q, c, vec2(0.3, 0.4), 0.006);
            alb = mix(alb, vec3(0.32, 0.22, 0.08), fr - cv);
            float face = smoothstep(0.17, 0.12, length((q - c - vec2(0.0, 0.06)) * vec2(1.0, 0.78)));
            float suit = smoothstep(0.02, -0.02, q.y - c.y + 0.12) * smoothstep(0.32, 0.26, abs(q.x - c.x) + (c.y - 0.12 - q.y) * -0.4);
            alb = mix(alb, mix(vec3(0.05, 0.04, 0.03), vec3(0.016, 0.014, 0.012), suit) + vec3(0.11, 0.075, 0.05) * face, cv);
          }
          float pale = rect(q, vec2(-1.4, 1.9), vec2(0.36, 0.46), 0.004);
          alb = mix(alb, alb * vec3(1.9, 1.75, 1.6) + vec3(0.02, 0.012, 0.006), pale);
          alb *= 1.0 - 0.75 * smoothstep(0.022, 0.012, length(q - vec2(-1.4, 2.48)));
        }
      } else {
        // painted block, a skirting board; on the side wall a whiteboard and, deep in, the door to a lit corridor under
        // its exit sign; on the back wall two dashboards high up
        alb = vec3(0.34, 0.36, 0.35) * (0.95 + 0.05 * rh(floor(q * 3.0)));
        alb *= 1.0 - 0.6 * step(q.y, 0.1);
        if(id == 4.0){
          vec2 wc = vec2(-5.8, 1.6);
          float wb = rect(q, wc, vec2(0.9, 0.6), 0.005);
          float ink = 0.0;
          for(int k = 0; k < 4; k++){
            float y0 = wc.y + 0.38 - float(k) * 0.2;
            ink += smoothstep(0.012, 0.004, abs(q.y - y0 - 0.03 * sin(q.x * 9.0 + float(k)))) * step(abs(q.x - wc.x + 0.35 - 0.1 * float(k)), 0.45 - 0.08 * float(k));
          }
          ink += smoothstep(0.012, 0.004, abs(length(q - wc - vec2(0.75, -0.05)) - 0.2));
          ink += smoothstep(0.012, 0.004, abs(q.y - (wc.y - 0.45 + 0.7 * exp(-(q.x - wc.x + 0.9) * 3.0)))) * step(abs(q.x - wc.x + 0.4), 0.5);
          alb = mix(alb, mix(vec3(0.62, 0.64, 0.63), vec3(0.06, 0.1, 0.25), clamp(ink, 0.0, 1.0)), wb);
          alb *= 1.0 - 0.6 * (rect(q, wc, vec2(0.93, 0.63), 0.004) - wb);
        }
        if(id == 4.0){
          // the door to the corridor, deep on the side wall: its lit wired-glass panel and the green exit sign
          vec2 dc = vec2(-4.2, 1.05);
          float door = rect(q, dc, vec2(0.46, 1.05), 0.005);
          float pane = rect(q, dc + vec2(0.0, 0.32), vec2(0.13, 0.42), 0.004);
          alb = mix(alb, vec3(0.16, 0.17, 0.18), door);
          float wire = max(smoothstep(0.003, 0.0, (0.5 - abs(fract((q.x + q.y) * 18.0) - 0.5)) / 18.0), smoothstep(0.003, 0.0, (0.5 - abs(fract((q.x - q.y) * 18.0) - 0.5)) / 18.0));
          emit += vec3(1.0, 0.82, 0.58) * uLev.w * pane * (1.0 - 0.35 * wire);
          alb *= 1.0 - pane;
          float ex = rect(q, dc + vec2(0.0, 1.3), vec2(0.17, 0.075), 0.004);
          float exIn = rect(q, dc + vec2(0.0, 1.3), vec2(0.145, 0.055), 0.003);
          float glyph = rect(q, dc + vec2(-0.07, 1.3), vec2(0.018, 0.035), 0.003) + rect(q, dc + vec2(0.04, 1.3), vec2(0.07, 0.008), 0.002);
          emit += vec3(0.12, 0.95, 0.38) * uLev.w * 1.6 * (ex - exIn * 0.12 + exIn * glyph * 0.6);
          alb *= 1.0 - ex;
        } else {
          // two wall displays high on the back wall: the lab's dashboard, a curve climbing to the top right
          for(int k = 0; k < 2; k++){
            vec2 c = vec2(-2.85 + 1.3 * float(k), 2.3);
            float bz = rect(q, c, vec2(0.6, 0.36), 0.004);
            float sc = rect(q, c, vec2(0.56, 0.32), 0.004);
            vec2 uv = (q - c) / vec2(0.56, 0.32) * 0.5 + 0.5;
            float cy = k == 0 ? 0.12 + 0.75 * pow(uv.x, 2.6) : 0.15 + 0.7 * (1.0 - exp(-uv.x * 2.2)) * (0.92 + 0.08 * sin(uv.x * 40.0));
            vec3 g = vec3(0.025, 0.04, 0.075) + vec3(0.07, 0.1, 0.16) * (smoothstep(0.03, 0.0, 0.5 - abs(fract(uv.y * 4.0) - 0.5)) * 0.4);
            g += (k == 0 ? vec3(1.0, 0.55, 0.2) : vec3(0.35, 0.8, 1.0)) * smoothstep(0.045, 0.012, abs(uv.y - cy)) * step(0.06, uv.x) * step(uv.x, 0.94);
            emit += g * sc * uLev.z * 4.0;
            alb = mix(alb, vec3(0.012), bz);
          }
        }
      }
    } else if(id == 2.0){
      // the suspended ceiling: 0.6 m tiles on a T-bar grid, the troffers in it
      vec2 q = vec2(h.x, -h.z);
      vec2 g = abs(fract(q / 0.6) - 0.5);
      alb = vec3(0.56, 0.56, 0.54) * (1.0 - 0.45 * smoothstep(0.47, 0.49, max(g.x, g.y)));
      for(int i = 0; i < 3; i++){
        for(int j = 0; j < 2; j++){
          vec2 c = vec2(j == 0 ? -TX : TX, TZ0 + float(i) * TDZ);
          float pan = rect(q, c, vec2(0.29, 0.59), 0.006);
          if(pan <= 0.0) continue;
          vec2 l = (q - c) / vec2(0.29, 0.59);
          float louvre = 0.75 + 0.25 * smoothstep(0.0, 0.5, abs(fract(l.y * 4.0) - 0.5) * 2.0) * (1.0 - l.x * l.x);
          alb = mix(alb, vec3(0.7), pan);
          emit += TROF_C * trofOn(i) * uLev.x * 0.6 * louvre * pan;
        }
      }
    } else if(id == 3.0){
      alb = lab ? vec3(0.2, 0.2, 0.19) : vec3(0.09, 0.03, 0.025);
    } else if(id == 10.0){
      // the racks: perforated doors (dark), a handle, and their status lights
      if(n.z > 0.5){
        float r = floor((h.x + 0.6) / 0.6);
        float u = fract((h.x + 0.6) / 0.6);
        float y = h.y - yF;
        alb = vec3(0.012, 0.013, 0.015) * (1.0 - 0.6 * smoothstep(0.03, 0.0, min(u, 1.0 - u)));
        alb += vec3(0.05) * rect(vec2(u, y), vec2(0.9, 1.2), vec2(0.012, 0.18), 0.004);
        // a status light every other U down the left of each door: steady green, some amber, a few blinking blue
        float row = floor(y / 0.09);
        vec2 key = vec2(r, row);
        float has = step(0.35, rh(key)) * step(0.15, y) * step(y, 2.2);
        float lx = 0.12 + 0.1 * floor(rh(key + 5.0) * 3.0);
        float dot_ = smoothstep(0.022, 0.008, length(vec2((u - lx) * 0.6, y - (row + 0.5) * 0.09)));
        float pick = rh(key + 11.0);
        vec3 lc = pick < 0.62 ? vec3(0.2, 1.0, 0.35) : pick < 0.82 ? vec3(1.0, 0.62, 0.12) : vec3(0.35, 0.55, 1.0);
        float blink = pick > 0.82 || rh(key + 17.0) > 0.7 ? step(0.35, fract(uTime * (0.35 + 0.9 * rh(key + 23.0)) + rh(key + 29.0))) : 1.0;
        emit += lc * uLev.z * 6.0 * dot_ * has * blink;
      } else {
        alb = vec3(0.05, 0.052, 0.056);
      }
    } else if(id >= 20.0 && id < 25.0){
      // a screen (its front): a training curve falling on a dark plot, or lines of code
      if(n.z > 0.5){
        float i = id - 20.0;
        float x = -2.1 + i * 1.05 + (rh(vec2(i, 3.0)) - 0.5) * 0.24;
        vec2 uv = vec2((h.x - x + 0.29) / 0.58, (h.y - yF - 0.88) / 0.34);
        float bez = rect(uv, vec2(0.5), vec2(0.47, 0.44), 0.01);
        vec3 scr = vec3(0.03, 0.045, 0.07);
        if(mod(i, 2.0) < 0.5){
          float cy = 0.18 + 0.62 * exp(-uv.x * 3.2) + 0.03 * sin(uv.x * 60.0 + i) * (1.0 - uv.x);
          scr += vec3(0.95, 0.55, 0.25) * smoothstep(0.03, 0.008, abs(uv.y - cy)) * step(0.08, uv.x) * step(uv.x, 0.92);
          scr += vec3(0.12, 0.16, 0.22) * (smoothstep(0.006, 0.0, abs(uv.y - 0.15)) + smoothstep(0.006, 0.0, abs(uv.x - 0.08)));
        } else {
          float ln = floor(uv.y * 14.0);
          float len = 0.15 + 0.6 * rh(vec2(ln, i));
          float ind = 0.08 + 0.06 * floor(rh(vec2(ln, i + 9.0)) * 3.0);
          float on = step(ind, uv.x) * step(uv.x, ind + len) * smoothstep(0.32, 0.18, abs(fract(uv.y * 14.0) - 0.5));
          scr += mix(vec3(0.45, 0.75, 0.95), vec3(0.75, 0.95, 0.5), step(0.6, rh(vec2(ln, i + 3.0)))) * 0.55 * on;
        }
        emit += scr * bez * uLev.z * 2.2;
        alb = vec3(0.015) * (1.0 - bez);
      }
    } else if(id == 32.0){
      // a drum shade: its fabric glows from the lamp inside, its open underside is hot
      emit += WARM_C * uLev.y * (n.y < -0.5 ? 0.9 : 0.07);
    }
    // light it: the room's own lights and the night's (the neon in the window)
    vec3 hw = (uModel * vec4(h, 1.0)).xyz;
    vec3 nw = normalize(mat3(uModel) * n);
    vec3 V = normalize(cameraPosition - hw);
    vec3 dif, spec; ldShade(hw, nw, V, R_, dif, spec);
    vec3 E = roomLight(h, n);
    // the boardroom table's polish: the pendant's long highlight in it
    if(id == 30.0 && n.y > 0.5){
      vec3 r = reflect(rd, n);
      float s = (yC - PEND_DROP - 0.16 - h.y) / max(r.y, 1e-3);
      vec3 rp = h + r * s;
      for(int k = 0; k < 3; k++) emit += WARM_C * uLev.y * 0.3 * smoothstep(0.3, 0.18, length(vec2(rp.x - PEND_X0 - PEND_DX * float(k), rp.z + 3.7))) * step(0.0, r.y);
    }
    // contact shadow where walls meet (a cheap occlusion) and the far corners darker
    float ao = 1.0;
    if(id <= 4.0){
      float dE = min(min(h.y - yF, yC - h.y), min(hx - abs(h.x), D + h.z));
      ao = 0.55 + 0.45 * smoothstep(0.0, 0.5, dE);
    }
    vec3 col = alb * (dif + E) * 0.318 * ao + spec * 0.05 + emit * uK;
    gl_FragColor = vec4(ldAtmos(col, vW), 1.0);
  }`;
const ROOM_VERT = /* glsl */ `
  varying vec3 vW; varying vec3 vL;
  void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

/** the room's plane (the glass opening's size, at the facade) and its material; `level(u)` sets its lights */
export function labRoom(o: LabRoomOpts) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...LD_U,
      uRoom: { value: new THREE.Vector4(o.w / 2 + o.side, -o.h / 2 - o.sillH, o.h / 2 + o.headH, o.depth) },
      uKind: { value: o.kind },
      uLev: { value: new THREE.Vector4(0, 0, 0, 0) },
      uK: { value: 1 },
      uTime: { value: 0 },
      uInv: { value: new THREE.Matrix4() },
      uModel: { value: new THREE.Matrix4() },
    },
    vertexShader: ROOM_VERT,
    fragmentShader: ROOM_FRAG,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), mat);
  mesh.onBeforeRender = () => {
    mesh.updateWorldMatrix(true, false);
    mat.uniforms.uInv.value.copy(mesh.matrixWorld).invert();
    mat.uniforms.uModel.value.copy(mesh.matrixWorld);
  };
  return {
    mesh,
    /** troffers, the pendant, the screens and racks, the corridor; k the master level; t the clock (the racks blink) */
    level(t: number, k: number, lev: { trof: number; pendant: number; screens: number; corridor: number }) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uK.value = k;
      mat.uniforms.uLev.value.set(lev.trof, lev.pendant, lev.screens, lev.corridor);
    },
  };
}
