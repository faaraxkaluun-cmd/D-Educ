import { describe, it, expect } from "vitest";
import { Chess } from "chess.js";
import { CHESS_POINTS, chessResult, validateChessMove, computerMove, replayChess } from "@/lib/chess";

describe("chess rules", () => {
  it("rejects illegal moves", () => {
    expect(() => validateChessMove([], "w", {from:"e2",to:"e5"})).toThrow();
  });
  it("rejects playing the opponent’s turn", () => {
    expect(() => validateChessMove([], "b", {from:"e7",to:"e5"})).toThrow("tour");
  });
  it("replays moves and identifies a real checkmate", () => {
    const c = replayChess([{from:"f2",to:"f3"},{from:"e7",to:"e5"},{from:"g2",to:"g4"},{from:"d8",to:"h4"}]);
    expect(chessResult(c)).toBe("black");
    expect(() => validateChessMove([{from:"f2",to:"f3"},{from:"e7",to:"e5"},{from:"g2",to:"g4"},{from:"d8",to:"h4"}],"w",{from:"e2",to:"e3"})).toThrow("terminée");
  });
  it("computer returns a legal move without changing the current position", () => {
    const c = new Chess(); const fen = c.fen(); const move = computerMove(c, 2);
    expect(c.fen()).toBe(fen); expect(move).toBeDefined();
    if (!move) throw new Error("No computer move");
    expect(c.moves()).toContain(move.san);
  });
  it("championship awards wins only, and shared points for draws", () => {
    expect(CHESS_POINTS.win).toBe(3); expect(CHESS_POINTS.draw).toBe(1); expect(CHESS_POINTS.loss).toBe(0);
  });
});