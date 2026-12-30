import { Hono } from "hono";
import { type Env, falha, soDono } from "./base.ts";

const METAS = 50;

export const metas = new Hono<{ Bindings: Env; Variables: { dono: number } }>();
metas.use(soDono);
metas.get("/", async (c) => c.json((await c.env.DB.prepare("SELECT id, nome, valor, prazo, carteira_id AS carteira FROM meta WHERE usuario_id = ? ORDER BY prazo, id").bind(c.get("dono")).all()).results));

metas.on(["POST", "PUT"], ["/", "/:id{\\d+}"], async (c) => {
  const corpo = Object(await c.req.json().catch(() => null)), db = c.env.DB, dono = c.get("dono"), id = c.req.param("id"), { valor, prazo, carteira } = corpo, nome = typeof corpo.nome === "string" ? corpo.nome.trim() : "";
  if ((c.req.method === "PUT") !== !!id) throw falha(404, "Esta meta já não existe.");
  if (!nome || nome.length > 60) throw falha(400, "Escreva um nome de até 60 letras.");
  if (typeof valor !== "number" || !(valor > 0) || valor > 1e12) throw falha(400, "Escreva um valor maior que zero.");
  if (typeof prazo !== "string" || !/^2\d{3}-(0[1-9]|1[0-2])$/.test(prazo)) throw falha(400, "Escolha o mês e o ano.");
  if (carteira !== null && !(await db.prepare("SELECT 1 FROM carteira WHERE id = ? AND usuario_id = ? AND simulada = 0").bind(Number(carteira), dono).first())) throw falha(404, "Esta carteira já não existe.");
  const { meta } = await (id
    ? db.prepare("UPDATE meta SET nome = ?, valor = ?, prazo = ?, carteira_id = ? WHERE id = ? AND usuario_id = ?").bind(nome, valor, prazo, carteira, Number(id), dono)
    : db.prepare("INSERT INTO meta (nome, valor, prazo, carteira_id, usuario_id) SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT count(*) FROM meta WHERE usuario_id = ?5) < ?6").bind(nome, valor, prazo, carteira, dono, METAS)).run();
  if (!meta.changes) throw id ? falha(404, "Esta meta já não existe.") : falha(409, `Dá para ter até ${METAS} metas. Exclua alguma para criar esta.`);
  return c.body(null, 204);
});
metas.delete("/:id{\\d+}", async (c) => {
  const { meta } = await c.env.DB.prepare("DELETE FROM meta WHERE id = ? AND usuario_id = ?").bind(Number(c.req.param("id")), c.get("dono")).run();
  if (!meta.changes) throw falha(404, "Esta meta já não existe.");
  return c.body(null, 204);
});
