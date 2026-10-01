import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { LectureStage, Professor, Student, applyEnv } from '../../../heroes/gh-professor.ts';
import { ChessMachine } from '../../../heroes/gh-machine.ts';
import { ChessGame, enableShadows } from '../../../heroes/gh-chess.ts';
import { Dust } from '../../../dust.ts';
import { INTRO, OUTRO } from '../copy.ts';

/**
 * THE LECTURE STAGE SET, shared by the intro and the outro (builder A).
 * Built once (cached in ctx.shared) and re-parented into whichever of the two
 * sections is on screen, so both see the same stage, Professor, Student,
 * machine and board (the outro's board is the intro's game, played on).
 *
 * Layout (metres, audience looks down -z): the Professor lectures at PROF,
 * the placard stands between her and the machine, the machine at MACHINE_AT,
 * the Student comes in from the right at STUDENT.
 */

export const SET = {
  /** the Professor's two marks: beside the machine for the unveil, then at the placard */
  profUnveil: new THREE.Vector3(0.0, 0, 0.16),
  profLecture: new THREE.Vector3(-1.6, 0, 0.12),
  placard: new THREE.Vector3(-0.8, 0, -0.16),
  machine: new THREE.Vector3(0.95, 0, -0.12),
  student: new THREE.Vector3(1.62, 0, -0.12),
  /** the board position: the machine plays copper (white), the Student cream (black) */
  fen: '4r1k1/pp2nppp/8/8/3Q4/5N2/PP3PPP/4R1K1',
  /** the board turned so copper (the machine) is on the left, cream (the Student) on the right */
  boardYaw: -Math.PI / 2,
};

export interface StageSet {
  root: THREE.Group;
  stage: LectureStage;
  prof: Professor;
  student: Student;
  machine: ChessMachine;
  game: ChessGame;
  dust: Dust;
}

export function stageSet(ctx: SectionCtx): Promise<StageSet> {
  const key = 'gh-a-stage';
  if (!ctx.shared[key]) ctx.shared[key] = build(ctx);
  return ctx.shared[key];
}

async function build(ctx: SectionCtx): Promise<StageSet> {
  const cin = ctx.cin;
  enableShadows(cin.renderer);
  await document.fonts.ready;
  await Promise.all([
    document.fonts.load('900 64px "Big Shoulders Display"'),
    document.fonts.load('700 32px "Martian Mono"'),
    document.fonts.load('italic 460 32px "Fraunces"'),
  ]).catch(() => undefined);
  const root = new THREE.Group();
  root.name = 'gh-a-stage';
  const stage = new LectureStage({ cartouche: INTRO.stage.cartouche, title: INTRO.stage.title, placard: INTRO.stage.placard });
  await stage.ready;
  root.add(stage.group);
  stage.placard.position.copy(SET.placard);
  const game = new ChessGame({ position: SET.fen, white: 'copper', black: 'cream', board: { squares: 'creamblack', plinth: false } });
  const machine = new ChessMachine({
    renderer: cin.renderer,
    game,
    boardYaw: SET.boardYaw,
    dial: { want: INTRO.dial, companies: { title: OUTRO.dial.title, a: OUTRO.dial.a, b: OUTRO.dial.b } },
  });
  await machine.ready;
  machine.group.position.copy(SET.machine);
  root.add(machine.group);
  const prof = new Professor();
  root.add(prof.group);
  const student = new Student();
  root.add(student.group);
  const dust = new Dust(cin.lensUniforms, 900, new THREE.Vector3(9, 5, 7), new THREE.Color(1.0, 0.85, 0.6));
  dust.points.position.set(0, 2.4, 0.5);
  root.add(dust.points);
  applyEnv(root, cin.envMap, 0.012);
  return { root, stage, prof, student, machine, game, dust };
}

/** put the shared set under this section's group (call at the top of update) */
export function mountSet(ctx: SectionCtx, set: StageSet) {
  if (set.root.parent !== ctx.group) ctx.group.add(set.root);
}
