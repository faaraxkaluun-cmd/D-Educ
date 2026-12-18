import { z } from 'zod';
export const vercelUrl = z.string().url().max(500).refine(value => {
  const u = new URL(value);
  return u.protocol === 'https:' && u.hostname.endsWith('.vercel.app') && !u.username && !u.password && !u.port;
}, 'Utilisez une adresse HTTPS Vercel.');
export const missionSchema = z.object({ id: z.string().uuid().optional(), slug: z.string().regex(/^[a-z0-9-]{2,80}$/), title: z.string().trim().min(2).max(150), subject: z.string().max(80), level: z.string().max(80), chapter: z.string().max(200), description: z.string().max(1000), objective: z.string().max(1000), difficulty: z.string().max(50), duration: z.number().int().min(1).max(600), game_url: vercelUrl.nullable(), cover_url: z.string().url().refine(v => new URL(v).protocol === 'https:').nullable(), diploma_title: z.string().max(150), active: z.boolean() });
export const resultSchema = z.object({ type: z.literal('djibeduc:result'), missionId: z.string().regex(/^[a-z0-9-]{2,80}$/), score: z.number().finite().min(0).max(1000000), attempts: z.number().int().min(1).max(10000), completedAt: z.string().datetime({ offset: true }), status: z.enum(['in_progress','completed']) }).strict();
export type MissionResult = z.infer<typeof resultSchema>;
export function acceptMissionMessage(value: unknown, origin: string, expectedUrl: string, sameFrame: boolean, slug: string) {
  if (!sameFrame || origin !== new URL(expectedUrl).origin) return null;
  const parsed = resultSchema.safeParse(value);
  return parsed.success && parsed.data.missionId === slug ? parsed.data : null;
}
export function missionShare(title: string, diploma: string, score: number, slug: string) {
  return `J’ai terminé ${title} sur DjibEduc ! ⭐ Score : ${score} points. 🏆 ${diploma}\nRésultat déclaré, non certifié.\nPeux-tu faire mieux ? Relève le défi : https://www.djiboutiai.app/jeux/mission/${slug}`;
}
