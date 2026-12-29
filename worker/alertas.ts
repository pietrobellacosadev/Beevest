import type { D1Database } from "@cloudflare/workers-types";
import { Hono } from "hono";
import { type Env, falha, soDono } from "./base.ts";
import { enviaAlertas } from "./email.ts";
import { NEGOCIAVEIS } from "./mercado.ts";

const ALERTAS = 100;

/** Confere os alertas em aberto contra o fechamento novo de cada ativo. Se houve desdobramento desde a última conferência, o valor pedido muda junto. */
export const CONFERE = `UPDATE alerta SET valor = n.valor, base = n.data, data = iif(n.bateu, n.data, NULL), preco = iif(n.bateu, n.preco, NULL)
  FROM (SELECT *, iif(acima, preco >= valor, preco <= valor) AS bateu FROM (
    SELECT l.id, l.acima, a.data, a.valor AS preco, round(l.valor / coalesce((SELECT exp(sum(ln(fator))) FROM evento e WHERE e.codigo = l.codigo AND e.data >= l.base AND e.data < a.data), 1), 8) AS valor
    FROM alerta l JOIN ativo a ON a.codigo = l.codigo WHERE l.data IS NULL AND a.data > l.base AND (?1 IS NULL OR l.usuario_id = ?1))) n
  WHERE n.id = alerta.id`;
const confere = (db: D1Database, dono?: number) => db.prepare(CONFERE).bind(dono ?? null);

export const alertas = new Hono<{ Bindings: Env; Variables: { dono: number } }>();
alertas.use(soDono);
alertas.get("/", async (c) => {
  const db = c.env.DB, dono = c.get("dono");
  const [, { results }] = await db.batch([confere(db, dono), db.prepare(`SELECT l.id, l.codigo, l.acima, l.valor, l.email, l.data, l.preco, l.visto, a.nome, a.tipo, a.valor AS agora, a.data AS quando
    FROM alerta l LEFT JOIN ativo a ON a.codigo = l.codigo WHERE l.usuario_id = ? ORDER BY l.data IS NOT NULL, l.data DESC, l.id DESC`).bind(dono)]);
  return c.json(results);
});
alertas.post("/", async (c) => {
  const corpo = Object(await c.req.json().catch(() => null)), db = c.env.DB, dono = c.get("dono"), codigo = String(corpo.codigo), { valor } = corpo;
  if (typeof valor !== "number" || !(valor > 0) || valor > 1e9) throw falha(400, "Escreva um valor maior que zero.");
  if (typeof corpo.acima !== "boolean" || typeof corpo.email !== "boolean") throw falha(400, "Escolha se o aviso é na alta ou na queda.");
  const { results: [tem] } = await db.prepare(`SELECT (SELECT count(*) FROM alerta WHERE usuario_id = ?1) AS n, (SELECT valor FROM ativo WHERE codigo = ?2 AND tipo IN ${NEGOCIAVEIS}) AS preco`).bind(dono, codigo).all<{ n: number; preco: number | null }>();
  if (tem.preco === null) throw falha(404, "Não conhecemos este ativo.");
  if (corpo.acima ? tem.preco >= valor : tem.preco <= valor) throw falha(400, corpo.acima ? "O preço já está nesse valor ou acima dele." : "O preço já está nesse valor ou abaixo dele.");
  if (tem.n >= ALERTAS) throw falha(409, `Dá para ter até ${ALERTAS} alertas. Exclua algum para criar este.`);
  await db.prepare("INSERT INTO alerta (usuario_id, codigo, acima, valor, base, email) SELECT ?1, codigo, ?3, ?4, data, ?5 FROM ativo WHERE codigo = ?2").bind(dono, codigo, corpo.acima ? 1 : 0, valor, corpo.email ? 1 : 0).run();
  return c.body(null, 204);
});
alertas.put("/vistos", async (c) => {
  await c.env.DB.prepare("UPDATE alerta SET visto = 1 WHERE usuario_id = ? AND data IS NOT NULL AND visto = 0").bind(c.get("dono")).run();
  return c.body(null, 204);
});
alertas.delete("/:id{\\d+}", async (c) => {
  const { meta } = await c.env.DB.prepare("DELETE FROM alerta WHERE id = ? AND usuario_id = ?").bind(Number(c.req.param("id")), c.get("dono")).run();
  if (!meta.changes) throw falha(404, "Este alerta já não existe.");
  return c.body(null, 204);
});

export type Aviso = { codigo: string; acima: number; valor: number; preco: number; data: string };
/** De hora em hora: confere os alertas de todos e manda os e-mails, um por pessoa. */
export async function avisa(env: Env) {
  await confere(env.DB).run();
  if (!env.RESEND_SEGREDO) return;
  // Vinte pessoas por vez, pelo tempo do plano grátis; as outras ficam para a próxima hora. Depois de três dias, um aviso de preço já não serve.
  const { results } = await env.DB.prepare(`SELECT u.email, json_group_array(l.id) AS ids, json_group_array(json_object('codigo', l.codigo, 'acima', l.acima, 'valor', l.valor, 'preco', l.preco, 'data', l.data)) AS avisos
    FROM alerta l JOIN usuario u ON u.id = l.usuario_id WHERE l.email = 1 AND l.avisado = 0 AND l.data >= (SELECT date(max(data), '-3 day') FROM ativo WHERE tipo = 'acao') GROUP BY u.id ORDER BY min(l.data), min(l.id) LIMIT 20`).all<{ email: string; ids: string; avisos: string }>();
  for (const r of results)
    try {
      await enviaAlertas(env, r.email, JSON.parse(r.avisos));
      await env.DB.prepare("UPDATE alerta SET avisado = 1 WHERE id IN (SELECT value FROM json_each(?))").bind(r.ids).run();
    } catch (e) {
      console.error("Alerta por e-mail:", String(e)); // fica para a próxima hora
    }
}
