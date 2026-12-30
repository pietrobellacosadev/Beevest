import { Hono } from "hono";
import { RENDE, TITULOS } from "../motor/rendafixa.ts";
import type { Cofrinho } from "../motor/simula.ts";
import { type Env, falha, soDono } from "./base.ts";

const METAS = 50;

export const metas = new Hono<{ Bindings: Env; Variables: { dono: number } }>();
metas.use(soDono);
metas.get("/", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT id, nome, valor, prazo, carteira_id AS carteira, cofrinho FROM meta WHERE usuario_id = ? ORDER BY prazo, id").bind(c.get("dono")).all<{ cofrinho: string | null }>();
  return c.json(results.map((m) => ({ ...m, cofrinho: m.cofrinho && JSON.parse(m.cofrinho) })));
});

const cabe = (v: unknown, maximo: number): v is number => typeof v === "number" && v >= 0 && v <= maximo;
function cofrinhoDe(veio: unknown) {
  if (veio == null) return null;
  const { mensal, tipo, indice, taxa } = Object(veio);
  if (!cabe(mensal, 1e10)) throw falha(400, "Confira quanto você guarda por mês.");
  if (typeof tipo !== "string" || !Object.hasOwn(TITULOS, tipo) || typeof indice !== "string" || !Object.hasOwn(RENDE, indice)) throw falha(400, "Escolha a renda fixa do cofrinho.");
  if (!cabe(taxa, 1000)) throw falha(400, "Confira a taxa.");
  return JSON.stringify({ mensal, tipo, indice, taxa } as Cofrinho);
}
/** O último dia do mês do prazo, que é o vencimento dos depósitos. */
const FIM = (prazo: string) => `date(${prazo} || '-01', '+1 month', '-1 day')`;

metas.on(["POST", "PUT"], ["/", "/:id{\\d+}"], async (c) => {
  const corpo = Object(await c.req.json().catch(() => null)), db = c.env.DB, dono = c.get("dono"), id = c.req.param("id"), { valor, prazo, carteira } = corpo, nome = typeof corpo.nome === "string" ? corpo.nome.trim() : "";
  if ((c.req.method === "PUT") !== !!id) throw falha(404, "Esta meta já não existe.");
  if (!nome || nome.length > 60) throw falha(400, "Escreva um nome de até 60 letras.");
  if (typeof valor !== "number" || !(valor > 0) || valor > 1e12) throw falha(400, "Escreva um valor maior que zero.");
  if (typeof prazo !== "string" || !/^2\d{3}-(0[1-9]|1[0-2])$/.test(prazo)) throw falha(400, "Escolha o mês e o ano.");
  if (carteira !== null && !(await db.prepare("SELECT 1 FROM carteira WHERE id = ? AND usuario_id = ? AND simulada = 0").bind(Number(carteira), dono).first())) throw falha(404, "Esta carteira já não existe.");
  const cofrinho = cofrinhoDe(corpo.cofrinho);
  const feitas = await db.batch(id
    ? [
      // Mudou o prazo: os depósitos que venciam com ele acompanham. Um título com vencimento próprio fica como está.
      db.prepare(`UPDATE titulo SET vencimento = ${FIM("?1")} WHERE fim IS NULL AND inicio < ${FIM("?1")} AND meta IN (SELECT id FROM meta WHERE id = ?2 AND usuario_id = ?3) AND vencimento = (SELECT ${FIM("prazo")} FROM meta WHERE id = ?2)`).bind(prazo, Number(id), dono),
      db.prepare("UPDATE meta SET nome = ?, valor = ?, prazo = ?, carteira_id = ?, cofrinho = ? WHERE id = ? AND usuario_id = ?").bind(nome, valor, prazo, carteira, cofrinho, Number(id), dono),
    ]
    : [db.prepare("INSERT INTO meta (nome, valor, prazo, carteira_id, usuario_id, cofrinho) SELECT ?1, ?2, ?3, ?4, ?5, ?7 WHERE (SELECT count(*) FROM meta WHERE usuario_id = ?5) < ?6").bind(nome, valor, prazo, carteira, dono, METAS, cofrinho)]);
  const { meta } = feitas.at(-1)!;
  if (!meta.changes) throw id ? falha(404, "Esta meta já não existe.") : falha(409, `Dá para ter até ${METAS} metas. Exclua alguma para criar esta.`);
  return c.body(null, 204);
});
metas.delete("/:id{\\d+}", async (c) => {
  const { meta } = await c.env.DB.prepare("DELETE FROM meta WHERE id = ? AND usuario_id = ?").bind(Number(c.req.param("id")), c.get("dono")).run();
  if (!meta.changes) throw falha(404, "Esta meta já não existe.");
  return c.body(null, 204);
});
