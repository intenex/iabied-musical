import assert from 'node:assert/strict';
import {test} from 'node:test';
import {OTHELLO_EXAMPLE,OTHELLO_TRANSCRIPT,othelloBrackets,othelloFlip,othelloIndex as ix,othelloInitialBoard,othelloIntervention,othelloLegalMoves,othelloPlay,othelloReplay,othelloSquare as sq,type OthelloCell} from './othello-intervention-model.ts';

test('official opening and two-move example use correct captures and alternating players',()=>{
 const opening=othelloInitialBoard();
 assert.deepEqual(othelloLegalMoves(opening,1).map(sq),['D3','C4','F5','E6']);
 assert.deepEqual(othelloBrackets(opening,ix('C4'),1).map(line=>line.map(sq)),[['C4','D4','E4']]);
 const after=othelloPlay(opening,ix('C4'),1);
 assert.equal(opening[ix('D4')],-1);assert.equal(after[ix('D4')],1);
 assert.deepEqual(othelloLegalMoves(after,-1).map(sq),['C3','E3','C5']);
 assert.deepEqual(othelloReplay(OTHELLO_TRANSCRIPT),OTHELLO_EXAMPLE);
 assert.equal(OTHELLO_EXAMPLE.player,1);assert.equal(OTHELLO_EXAMPLE.board[ix('D4')],-1);
 assert.equal(OTHELLO_EXAMPLE.board.filter(Boolean).length,6);
 assert.deepEqual(othelloLegalMoves(OTHELLO_EXAMPLE.board,1).map(sq),['C2','D3','F5','E6']);
});

test('D4 counterfactual changes exactly one cell and exposes the two new brackets',()=>{
 const {board,player}=OTHELLO_EXAMPLE,snapshot=[...board];
 const result=othelloIntervention(board,player,ix('D4'),true);
 assert.deepEqual(board,snapshot);
 assert.deepEqual(result.edited.flatMap((cell,i)=>cell!==board[i]?[sq(i)]:[]),['D4']);
 assert.deepEqual(result.added.map(sq),['B2','F6']);assert.deepEqual(result.removed.map(sq),['D3']);
 assert.deepEqual(result.kept.map(sq),['C2','F5','E6']);
 assert.deepEqual(othelloBrackets(result.edited,ix('B2'),player).map(line=>line.map(sq)),[['B2','C3','D4']]);
 assert.deepEqual(othelloBrackets(result.edited,ix('F6'),player).map(line=>line.map(sq)),[['F6','E5','D4']]);
 assert.deepEqual(othelloBrackets(board,ix('B2'),player),[]);
 assert.deepEqual(othelloBrackets(result.edited,ix('D3'),player),[]);
 assert.equal(result.before.length,4);assert.equal(result.after.length,5);
});

test('every selectable occupied tile supplies a real changed legal move and an explanatory bracket',()=>{
 const {board,player}=OTHELLO_EXAMPLE;
 for(let tile=0;tile<64;tile++)if(board[tile]){
  const result=othelloIntervention(board,player,tile,true);
  assert.equal(result.edited[tile],-board[tile]);
  assert.ok(result.added.length>0,`No new move for ${sq(tile)}`);
  const witness=result.added[0],lines=othelloBrackets(result.edited,witness,player);
  assert.ok(lines.length>0);assert.ok(lines[0].includes(tile));
  assert.equal(othelloBrackets(board,witness,player).length,0);
  for(const line of lines){
   assert.equal(result.edited[line[0]],0);assert.equal(result.edited[line.at(-1)!],player);
   assert.ok(line.slice(1,-1).every(i=>result.edited[i]===-player));
  }
  assert.deepEqual(othelloFlip(result.edited,tile),board);
  const reset=othelloIntervention(board,player,tile,false);
  assert.deepEqual(reset.before,reset.after);assert.deepEqual(reset.added,[]);assert.deepEqual(reset.removed,[]);
 }
});

test('horizontal rays never wrap across board edges',()=>{
 const board:OthelloCell[]=Array(64).fill(0);
 board[ix('A2')]=-1;board[ix('B2')]=1;
 assert.deepEqual(othelloBrackets(board,ix('H1'),1),[]);
 board.fill(0);board[ix('H1')]=-1;board[ix('G1')]=1;
 assert.deepEqual(othelloBrackets(board,ix('A2'),1),[]);
});

test('all eight directions capture every bracketed opposing disc',()=>{
 const board:OthelloCell[]=Array(64).fill(0),move=ix('D4');
 for(const [dr,dc] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]){
  board[(3+dr)*8+3+dc]=-1;board[(3+2*dr)*8+3+2*dc]=1;
 }
 assert.equal(othelloBrackets(board,move,1).length,8);
 const after=othelloPlay(board,move,1);
 assert.equal(after.filter(cell=>cell===1).length,17);assert.equal(after.filter(cell=>cell===-1).length,0);
 assert.equal(board[move],0);
});

test('own discs, an empty gap, an occupied move or an open edge cannot make a bracket',()=>{
 const board:OthelloCell[]=Array(64).fill(0);
 board[ix('B1')]=1;board[ix('C1')]=-1;board[ix('D1')]=1;
 assert.deepEqual(othelloBrackets(board,ix('A1'),1),[]);
 board[ix('B1')]=-1;board[ix('C1')]=0;
 assert.deepEqual(othelloBrackets(board,ix('A1'),1),[]);
 board[ix('C1')]=-1;board[ix('D1')]=-1;
 assert.deepEqual(othelloBrackets(board,ix('A1'),1),[]);
 assert.deepEqual(othelloBrackets(board,ix('B1'),1),[]);
 assert.throws(()=>othelloPlay(board,ix('A1'),1),RangeError);
});

test('color reversal preserves legality with the player reversed; full boards have no legal moves',()=>{
 const {board}=OTHELLO_EXAMPLE;
 const reversed=board.map(cell=>cell===1?-1:cell===-1?1:0) as OthelloCell[];
 assert.deepEqual(othelloLegalMoves(board,1),othelloLegalMoves(reversed,-1));
 assert.deepEqual(othelloLegalMoves(Array(64).fill(1),1),[]);
 assert.deepEqual(othelloLegalMoves(Array(64).fill(-1),-1),[]);
});

test('coordinate conversion round-trips all 64 squares and rejects malformed input',()=>{
 for(let i=0;i<64;i++)assert.equal(ix(sq(i)),i);
 assert.equal(ix('d4'),ix('D4'));
 for(const value of ['A0','A9','I1','A10','D4x',' D4',''])assert.throws(()=>ix(value),RangeError);
 for(const value of [-1,64,.5,NaN,Infinity])assert.throws(()=>sq(value),RangeError);
 assert.throws(()=>othelloFlip(OTHELLO_EXAMPLE.board,ix('A1')),RangeError);
 assert.throws(()=>othelloBrackets(Array(63).fill(0),0,1),RangeError);
 assert.throws(()=>othelloBrackets(Array(64).fill(2),0,1),RangeError);
});
