import { Chess, type Move, type Square } from "chess.js";

export const CHESS_POINTS = { win: 3, draw: 1, loss: 0 } as const;
export type ChessMove = { from: string; to: string; promotion?: string | undefined };
export type ChessResult = "white" | "black" | "draw" | null;

export function replayChess(moves: ChessMove[]) {
  const chess = new Chess();
  for (const move of moves) chess.move({ from: move.from, to: move.to, ...(move.promotion ? { promotion: move.promotion } : {}) });
  return chess;
}

export function chessResult(chess: Chess): ChessResult {
  if (chess.isCheckmate()) return chess.turn() === "w" ? "black" : "white";
  if (chess.isDraw()) return "draw";
  return null;
}

export function validateChessMove(moves: ChessMove[], color: "w" | "b", move: ChessMove) {
  const chess = replayChess(moves);
  if (chess.isGameOver()) throw new Error("La partie est terminée.");
  if (chess.turn() !== color) throw new Error("Ce n’est pas votre tour.");
  try { chess.move({ from: move.from, to: move.to, ...(move.promotion ? { promotion: move.promotion } : {}) }); } catch { throw new Error("Coup non autorisé."); }
  return { fen: chess.fen(), result: chessResult(chess), moves: [...moves, move] };
}

const VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
function evaluate(chess: Chess) {
  if (chess.isCheckmate()) return chess.turn() === "w" ? -100000 : 100000;
  if (chess.isDraw()) return 0;
  return chess.board().flat().reduce((sum, p) => sum + (p ? (p.color === "w" ? 1 : -1) * VALUES[p.type] : 0), 0);
}
function search(chess: Chess, depth: number, alpha: number, beta: number): number {
  if (!depth || chess.isGameOver()) return evaluate(chess);
  const white = chess.turn() === "w";
  let best = white ? -Infinity : Infinity;
  const moves = chess.moves({ verbose: true }).sort((a,b) => Number(!!b.captured) - Number(!!a.captured));
  for (const move of moves) {
    chess.move(move); const score = search(chess, depth - 1, alpha, beta); chess.undo();
    best = white ? Math.max(best, score) : Math.min(best, score);
    if (white) alpha = Math.max(alpha, best); else beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}
export function computerMove(chess: Chess, depth: number): Move | undefined {
  const moves = chess.moves({ verbose: true });
  if (depth === 0) return moves[Math.floor(Math.random() * moves.length)];
  const white = chess.turn() === "w";
  let best = white ? -Infinity : Infinity;
  let selected: Move | undefined;
  for (const move of moves) {
    chess.move(move); const score = search(chess, depth - 1, -Infinity, Infinity); chess.undo();
    if (!selected || (white ? score > best : score < best)) { best = score; selected = move; }
  }
  return selected;
}
export function legalTargets(chess: Chess, square: Square) { return chess.moves({ square, verbose: true }).map(m => m.to); }