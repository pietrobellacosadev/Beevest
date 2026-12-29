import { Hono } from "hono";
import { type Env, falha, hash, soDono } from "./base.ts";
import { enviaAlertas } from "./email.ts";
import { NEGOCIAVEIS } from "./mercado.ts";

const ALERTAS = 100;

/** Confere os alertas em aberto contra cada fechamento desde a última conferência, e fica com o primeiro que chegou ao valor. Se houve desdobramento no meio, o valor pedido muda junto. */
export const confereSql = (soDela: boolean) => `WITH olha AS (
    SELECT l.id, l.codigo, l.acima, l.valor, l.base, l.referencia, a.data AS ate, a.valor AS agora FROM alerta l JOIN ativo a ON a.codigo = l.codigo WHERE l.data IS NULL AND a.data > l.base${soDela ? " AND l.usuario_id = ?1" : ""}
  ), dias AS (
    SELECT o.*, s.ano || '-' || j.key AS dia, j.value AS preco FROM olha o JOIN serie s ON s.codigo = o.codigo AND s.ano BETWEEN CAST(substr(o.base, 1, 4) AS INTEGER) AND CAST(substr(o.ate, 1, 4) AS INTEGER) JOIN json_each(s.dias) j WHERE s.ano || '-' || j.key > o.base AND s.ano || '-' || j.key < o.ate
    UNION ALL SELECT *, ate, agora FROM olha
  ), contas AS (SELECT *, coalesce((SELECT exp(sum(ln(fator))) FROM evento e WHERE e.codigo = dias.codigo AND e.data >= dias.base AND e.data < dias.dia), 1) AS fator FROM dias
  ), vistos AS (SELECT *, round(valor / fator, 8) AS alvo, iif(acima, preco >= round(valor / fator, 8), preco <= round(valor / fator, 8)) AS bateu FROM contas
  ), n AS (SELECT *, row_number() OVER (PARTITION BY id ORDER BY bateu DESC, iif(bateu, dia, ''), dia DESC) AS vez FROM vistos)
  UPDATE alerta SET valor = n.alvo, base = n.dia, referencia = n.preco, data = iif(n.bateu, n.dia, NULL), preco = iif(n.bateu, n.preco, NULL), salto = n.bateu AND coalesce(n.preco * n.fator / n.referencia NOT BETWEEN 0.55 AND 1.8, 0)
  FROM n WHERE n.id = alerta.id AND n.vez = 1`;

export const alertas = new Hono<{ Bindings: Env; Variables: { dono: number } }>();
alertas.use(soDono);
alertas.get("/", async (c) => {
  const db = c.env.DB, dono = c.get("dono");
  const [, { results }] = await db.batch([db.prepare(confereSql(true)).bind(dono), db.prepare(`SELECT l.id, l.codigo, l.acima, l.valor, l.email, l.data, l.preco, l.salto, l.visto, a.data < date('now', '-30 day') AS parado, a.nome, a.tipo, a.valor AS agora, a.data AS quando
    FROM alerta l LEFT JOIN ativo a ON a.codigo = l.codigo WHERE l.usuario_id = ? ORDER BY l.data IS NOT NULL, l.data DESC, l.id DESC`).bind(dono)]);
  return c.json(results);
});
alertas.post("/", async (c) => {
  const corpo = Object(await c.req.json().catch(() => null)), db = c.env.DB, dono = c.get("dono"), codigo = String(corpo.codigo), { valor } = corpo;
  if (typeof valor !== "number" || !(valor > 0) || valor > 1e9) throw falha(400, "Escreva um valor maior que zero.");
  if (typeof corpo.acima !== "boolean" || typeof corpo.email !== "boolean") throw falha(400, "Escolha se o aviso é na alta ou na queda.");
  const { results: [tem] } = await db.prepare(`SELECT (SELECT count(*) FROM alerta WHERE usuario_id = ?1) AS n, valor AS preco, data < date('now', '-30 day') AS parado FROM (SELECT 1) LEFT JOIN ativo ON codigo = ?2 AND tipo IN ${NEGOCIAVEIS}`).bind(dono, codigo).all<{ n: number; preco: number | null; parado: number }>();
  if (tem.preco === null) throw falha(404, "Não conhecemos este ativo.");
  if (tem.parado) throw falha(400, "Este ativo não tem preço novo há mais de 30 dias, e o alerta nunca chegaria.");
  if (corpo.acima ? tem.preco >= valor : tem.preco <= valor) throw falha(400, corpo.acima ? "O preço já está nesse valor ou acima dele." : "O preço já está nesse valor ou abaixo dele.");
  if (tem.n >= ALERTAS) throw falha(409, `Dá para ter até ${ALERTAS} alertas. Exclua algum para criar este.`);
  await db.prepare("INSERT INTO alerta (usuario_id, codigo, acima, valor, base, referencia, email) SELECT ?1, codigo, ?3, ?4, data, valor, ?5 FROM ativo WHERE codigo = ?2").bind(dono, codigo, corpo.acima ? 1 : 0, valor, corpo.email ? 1 : 0).run();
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

export type Aviso = { nome: string; acima: number; valor: number; preco: number; data: string; salto: number };
/** O Resend grátis manda 100 e-mails por dia, e os códigos de entrada saem da mesma conta: os alertas ficam com menos da metade. */
const POR_DIA = 40;
/** De hora em hora: confere os alertas de todos e manda os e-mails, um por pessoa. */
export async function avisa(env: Env) {
  await env.DB.prepare(confereSql(false)).run();
  if (!env.RESEND_SEGREDO) return;
  const restam = POR_DIA - (await env.DB.prepare("SELECT count(DISTINCT usuario_id || ' ' || avisado) AS n FROM alerta WHERE avisado > unixepoch() - 86400").first<number>("n"))!;
  // Dez pessoas por vez, pelo tempo do plano grátis; quem falhou vai para o fim da fila. Depois de três dias, um aviso de preço já não serve.
  const { results } = await env.DB.prepare(`SELECT u.email, json_group_array(l.id) AS ids, json_group_array(json_object('nome', iif(a.tipo = 'tesouro', a.nome, l.codigo), 'acima', l.acima, 'valor', l.valor, 'preco', l.preco, 'data', l.data, 'salto', l.salto)) AS avisos
    FROM alerta l JOIN usuario u ON u.id = l.usuario_id JOIN ativo a ON a.codigo = l.codigo WHERE l.email = 1 AND l.avisado = 0 AND l.data >= (SELECT date(max(data), '-3 day') FROM ativo WHERE tipo = 'acao') GROUP BY u.id ORDER BY max(l.tentado), min(l.data), min(l.id) LIMIT ?`).bind(Math.max(0, Math.min(10, restam))).all<{ email: string; ids: string; avisos: string }>();
  for (const r of results)
    try {
      await env.DB.prepare("UPDATE alerta SET tentado = unixepoch() WHERE id IN (SELECT value FROM json_each(?))").bind(r.ids).run();
      await enviaAlertas(env, r.email, JSON.parse(r.avisos), `alertas-${await hash(r.ids)}`);
      await env.DB.prepare("UPDATE alerta SET avisado = unixepoch() WHERE id IN (SELECT value FROM json_each(?))").bind(r.ids).run();
    } catch (e) {
      console.error("Alerta por e-mail:", String(e)); // fica para a próxima hora
    }
}
