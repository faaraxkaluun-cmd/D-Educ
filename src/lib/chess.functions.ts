import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { replayChess, validateChessMove, type ChessMove } from "@/lib/chess";

export const chessAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    id: z.string().uuid(), version: z.number().int().min(0),
    action: z.enum(["move", "resign", "cancel", "offer-draw", "accept-draw"]),
    move: z.object({ from: z.string().regex(/^[a-h][1-8]$/), to: z.string().regex(/^[a-h][1-8]$/), promotion: z.enum(["q","r","b","n"]).optional() }).optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: duel, error } = await context.supabase.from("chess_duels").select("*").eq("id", data.id).single();
    if (error || !duel || ![duel.white_id, duel.black_id].includes(context.userId)) throw new Error("Duel inaccessible.");
    if (duel.version !== data.version) throw new Error("La partie a changé. Réessayez.");
    if (!["waiting","playing"].includes(duel.status)) throw new Error("La partie est terminée.");
    const color = duel.white_id === context.userId ? "w" : "b";
    const opponent = color === "w" ? duel.black_id : duel.white_id;
    let fen = duel.fen;
    let moves = z.array(z.object({ from: z.string(), to: z.string(), promotion: z.string().optional() })).parse(duel.moves) as ChessMove[];
    let status = duel.status;
    let result: "white" | "black" | "draw" | null = null;
    let drawOffer = duel.draw_offer;
    if (data.action === "cancel") {
      if (status !== "waiting") throw new Error("Abandonnez la partie commencée.");
      status = "cancelled";
    } else {
      if (status !== "playing" || !opponent) throw new Error("En attente d’un adversaire.");
      if (data.action === "move") {
        if (!data.move) throw new Error("Coup requis.");
        const next = validateChessMove(moves, color, data.move);
        fen = next.fen; moves = next.moves; result = next.result;
        status = result ? "finished" : "playing"; drawOffer = null;
      } else if (data.action === "resign") {
        result = color === "w" ? "black" : "white"; status = "finished";
      } else if (data.action === "offer-draw") { drawOffer = context.userId; }
      else if (data.action === "accept-draw") {
        if (drawOffer !== opponent) throw new Error("Aucune proposition de nulle adverse.");
        status = "finished"; result = "draw"; drawOffer = null;
      }
    }
    // Replay, rather than trusting FEN or a result supplied by the browser.
    if (replayChess(moves).fen() !== fen) throw new Error("Position invalide.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: commitError } = await supabaseAdmin.rpc("commit_chess_turn", {
      _id: duel.id, _actor: context.userId, _version: data.version, _fen: fen, _moves: moves,
      // PostgreSQL parameters are nullable; the generated RPC types omit null.
      _status: status, _result: result as unknown as string, _draw_offer: drawOffer as unknown as string,
    });
    if (commitError) throw new Error("Action non enregistrée : actualisez la partie ou vérifiez l’ouverture de l’arène.");
    return { ok: true };
  });