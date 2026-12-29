import { Hono } from "hono";
import { type Env, falha, soDono } from "./base.ts";
import { NEGOCIAVEIS } from "./mercado.ts";

const FAVORITOS = 200;

export const favoritos = new Hono<{ Bindings: Env; Variables: { dono: number } }>();
favoritos.use(soDono);
favoritos.get("/", async (c) => c.json((await c.env.DB.prepare("SELECT codigo FROM favorito WHERE usuario_id = ?").bind(c.get("dono")).all<{ codigo: string }>()).results.map((f) => f.codigo)));
favoritos.put("/", async (c) => {
  const dono = c.get("dono"), codigo = String(Object(await c.req.json().catch(() => null)).codigo);
  const { results: [tem] } = await c.env.DB.prepare(`SELECT (SELECT count(*) FROM favorito WHERE usuario_id = ?1) AS n, (SELECT 1 FROM ativo WHERE codigo = ?2 AND tipo IN ${NEGOCIAVEIS}) AS existe`).bind(dono, codigo).all<{ n: number; existe: number | null }>();
  if (!tem.existe) throw falha(404, "Não conhecemos este ativo.");
  if (tem.n >= FAVORITOS) throw falha(409, `Dá para ter até ${FAVORITOS} favoritos. Tire algum para incluir este.`);
  await c.env.DB.prepare("INSERT OR IGNORE INTO favorito (usuario_id, codigo) VALUES (?, ?)").bind(dono, codigo).run();
  return c.body(null, 204);
});
favoritos.delete("/", async (c) => {
  await c.env.DB.prepare("DELETE FROM favorito WHERE usuario_id = ? AND codigo = ?").bind(c.get("dono"), String(Object(await c.req.json().catch(() => null)).codigo)).run();
  return c.body(null, 204);
});
