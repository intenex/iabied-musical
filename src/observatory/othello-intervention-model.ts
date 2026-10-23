/** Exact Othello rules for authored teaching positions. No learned model or recorded activations. */
export type OthelloPlayer = 1 | -1;
export type OthelloCell = OthelloPlayer | 0;
export type OthelloBoard = readonly OthelloCell[];
export const OTHELLO_PAPER = 'https://arxiv.org/html/2210.13382v5';
export const OTHELLO_RULES = 'https://www.worldothello.org/about/about-othello/othello-rules/official-rules/english';
const DIRECTIONS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]] as const;

export function othelloIndex(square: string): number {
  if (!/^[a-h][1-8]$/i.test(square)) throw new RangeError('Use a square from A1 to H8.');
  return (Number(square[1])-1)*8+square.toUpperCase().charCodeAt(0)-65;
}
export function othelloSquare(index: number): string {
  if (!Number.isInteger(index)||index<0||index>=64) throw new RangeError('Square index must be from 0 to 63.');
  return `${String.fromCharCode(65+index%8)}${Math.floor(index/8)+1}`;
}
function validateBoard(board: OthelloBoard) {
  if (board.length!==64||Array.from(board).some(cell=>cell!==0&&cell!==1&&cell!==-1)) throw new RangeError('An Othello board needs 64 black, white or empty cells.');
}
export function othelloInitialBoard(): OthelloCell[] {
  const board: OthelloCell[]=Array(64).fill(0);
  board[othelloIndex('D4')]=-1;board[othelloIndex('E4')]=1;
  board[othelloIndex('D5')]=1;board[othelloIndex('E5')]=-1;
  return board;
}
/** Each successful ray includes the proposed move, opposing discs, then the friendly endpoint. */
export function othelloBrackets(board: OthelloBoard, move: number, player: OthelloPlayer): number[][] {
  validateBoard(board);othelloSquare(move);
  if (player!==1&&player!==-1) throw new RangeError('Player must be black or white.');
  if (board[move]!==0) return [];
  const row=Math.floor(move/8),col=move%8,lines:number[][]=[];
  for (const [dr,dc] of DIRECTIONS) {
    let r=row+dr,c=col+dc;
    const line=[move];
    while(r>=0&&r<8&&c>=0&&c<8&&board[r*8+c]===-player){line.push(r*8+c);r+=dr;c+=dc;}
    if(line.length>1&&r>=0&&r<8&&c>=0&&c<8&&board[r*8+c]===player)lines.push([...line,r*8+c]);
  }
  return lines;
}
export function othelloLegalMoves(board: OthelloBoard, player: OthelloPlayer): number[] {
  validateBoard(board);
  return Array.from({length:64},(_,i)=>i).filter(i=>othelloBrackets(board,i,player).length>0);
}
export function othelloPlay(board: OthelloBoard, move: number, player: OthelloPlayer): OthelloCell[] {
  const lines=othelloBrackets(board,move,player);
  if(!lines.length)throw new RangeError('A move must bracket at least one opposing disc.');
  const next=[...board];next[move]=player;
  for(const line of lines)for(const square of line.slice(1,-1))next[square]=player;
  return next;
}
/** Replay a short authored transcript. These examples contain no passes. */
export function othelloReplay(transcript: readonly string[]) {
  let board=othelloInitialBoard(),player:OthelloPlayer=1;
  for(const square of transcript){board=othelloPlay(board,othelloIndex(square),player);player=player===1?-1:1;}
  return {board,player};
}
export function othelloFlip(board: OthelloBoard, tile: number): OthelloCell[] {
  validateBoard(board);othelloSquare(tile);
  if(board[tile]===0)throw new RangeError('Select an occupied tile for an internal color flip.');
  const next=[...board];next[tile]=board[tile]===1?-1:1;return next;
}
export function othelloIntervention(board: OthelloBoard, player: OthelloPlayer, tile: number, flipped: boolean) {
  const edited=flipped?othelloFlip(board,tile):[...board];
  const before=othelloLegalMoves(board,player),after=othelloLegalMoves(edited,player);
  const added=after.filter(i=>!before.includes(i)),removed=before.filter(i=>!after.includes(i)),kept=before.filter(i=>after.includes(i));
  return {edited,before,after,added,removed,kept};
}

// Authored example follows the first two moves in the federation's sample game.
// It is not Figure 2's board or a dataset sample from Li et al.
export const OTHELLO_TRANSCRIPT = ['C4','C3'] as const;
export const OTHELLO_EXAMPLE = othelloReplay(OTHELLO_TRANSCRIPT);
