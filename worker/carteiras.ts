import { type Context, Hono } from "hono";
import { type Ativo, diaBr, hoje, type Movimentacao, resume, semAtivo, TIPOS, type Tipo } from "../motor/carteira.ts";
import { codigoDe, movsDe, RENDE, TITULOS, type Titulo } from "../motor/rendafixa.ts";
import { soma } from "../motor/evolucao.ts";
import { type Env, falha, soDono } from "./base.ts";
import { NEGOCIAVEIS } from "./mercado.ts";

type C = Context<{ Bindings: Env; Variables: { dono: number } }>;
const CARTEIRAS = 30, MOVIMENTACOES = 5_000, TITULOS_DELA = 200;

export const carteiras = new Hono<{ Bindings: Env; Variables: { dono: number } }>();
carteiras.use("/carteiras/*", soDono);

const corpo = async (c: C): Promise<Record<string, unknown>> => {
  const lido = await c.req.json().catch(() => null);
  return Object(lido);
};
const nomeDe = ({ nome }: Record<string, unknown>) => {
  const limpo = typeof nome === "string" ? nome.trim().replace(/\s+/g, " ") : "";
  if (!limpo || limpo.length > 40) throw falha(400, "Dê um nome de até 40 letras para a carteira.");
  return limpo;
};
const achou = ({ meta }: { meta: { changes: number } }, erro = "Esta carteira não existe mais. Atualize a página.") => { if (!meta.changes) throw falha(404, erro); };

carteiras.get("/carteiras", async (c) => {
  const db = c.env.DB, dono = c.get("dono"), DELE = "FROM movimentacao JOIN carteira ON carteira.id = carteira_id WHERE usuario_id = ?";
  const [lista, movs, ativos, titulos, indices] = await db.batch([
    db.prepare("SELECT id, nome, simulada FROM carteira WHERE usuario_id = ? ORDER BY id").bind(dono),
    db.prepare(`SELECT movimentacao.* ${DELE}`).bind(dono),
    db.prepare(`SELECT codigo, tipo, nome, valor, data, vencimento FROM ativo WHERE codigo IN (SELECT codigo ${DELE})`).bind(dono),
    db.prepare(`SELECT titulo.* ${DELE.replaceAll("movimentacao", "titulo")} ORDER BY titulo.id`).bind(dono),
    // Quanto os títulos valem depende do CDI e do IPCA desde a primeira aplicação. Sem títulos, a comparação com nada não traz nenhum.
    db.prepare(`SELECT codigo, ano, dias FROM serie WHERE codigo IN ('CDI', 'IPCA') AND ano >= (SELECT min(CAST(min(inicio) AS INTEGER), CAST(strftime('%Y') AS INTEGER) - 2) ${DELE.replaceAll("movimentacao", "titulo")})`).bind(dono),
  ]);
  const de = Map.groupBy(movs.results as (Movimentacao & { carteira_id: number })[], (m) => m.carteira_id), titulosDe = Map.groupBy(titulos.results as (Titulo & { carteira_id: number })[], (t) => t.carteira_id);
  return c.json({
    carteiras: (lista.results as { id: number; nome: string; simulada: number }[]).map((k) => ({ ...k, simulada: !!k.simulada, movimentacoes: (de.get(k.id) ?? []).map(({ carteira_id, ...m }) => m), titulos: (titulosDe.get(k.id) ?? []).map(({ carteira_id, ...t }) => ({ ...t, diaria: !!t.diaria, isento: !!t.isento })) })),
    ativos: Object.fromEntries((ativos.results as Ativo[]).map((a) => [a.codigo, a])),
    indices: indices.results,
  });
});

carteiras.post("/carteiras", async (c) => {
  const dados = await corpo(c), dono = c.get("dono");
  const nova = await c.env.DB.prepare(`INSERT INTO carteira (usuario_id, nome, simulada) SELECT ?1, ?2, ?3 WHERE (SELECT count(*) FROM carteira WHERE usuario_id = ?1) < ${CARTEIRAS} RETURNING id`)
    .bind(dono, nomeDe(dados), dados.simulada === true ? 1 : 0).first();
  if (!nova) throw falha(400, `Cada conta guarda até ${CARTEIRAS} carteiras.`);
  return c.json(nova);
});
carteiras.put("/carteiras/:id", async (c) => {
  achou(await c.env.DB.prepare("UPDATE carteira SET nome = ? WHERE id = ? AND usuario_id = ?").bind(nomeDe(await corpo(c)), c.req.param("id"), c.get("dono")).run());
  return c.body(null, 204);
});
carteiras.delete("/carteiras/:id", async (c) => {
  achou(await c.env.DB.prepare("DELETE FROM carteira WHERE id = ? AND usuario_id = ?").bind(c.req.param("id"), c.get("dono")).run());
  return c.body(null, 204);
});

const dataCerta = (data: unknown): data is string => typeof data === "string" && /^\d{4}-\d\d-\d\d$/.test(data) && new Date(`${data}T12:00Z`).toJSON()?.slice(0, 10) === data;
const n = (v: unknown, nome: string, minimo: number, maximo = 1e10) => {
  if (typeof v !== "number" || !(v >= minimo && v <= maximo)) throw falha(400, `Confira ${nome}.`);
  return v;
};
async function movimentacao(c: C, veio?: Record<string, unknown>): Promise<Omit<Movimentacao, "id">> {
  const { tipo, codigo, data, quantidade, valor, taxas } = veio ?? await corpo(c);
  if (!TIPOS.includes(tipo as Tipo)) throw falha(400, "Escolha o tipo da movimentação.");
  if (!dataCerta(data) || data < "1994-07-01" || data > hoje()) throw falha(400, "Escolha uma data entre julho de 1994, quando o real começou, e hoje.");
  const dinheiro = semAtivo(tipo as Tipo), desdobra = tipo === "desdobramento";
  if (!dinheiro && (typeof codigo !== "string" || !(await c.env.DB.prepare(`SELECT 1 FROM ativo WHERE codigo = ? AND tipo IN ${NEGOCIAVEIS}`).bind(codigo).first()))) throw falha(400, "Escolha um ativo da lista.");
  return {
    tipo: tipo as Tipo, data, codigo: dinheiro ? null : (codigo as string),
    quantidade: dinheiro ? 1 : Math.round(n(quantidade, "a quantidade", 1e-8) * 1e8) / 1e8,
    // Uma compra pode sair de graça: é assim que se anota uma bonificação.
    valor: n(valor, dinheiro ? "o valor" : desdobra ? "a quantidade de antes" : "o preço", dinheiro ? 0.01 : desdobra ? 1e-8 : 0),
    taxas: dinheiro || desdobra ? 0 : n(taxas, "as taxas", 0),
  };
}
// shortcut: duas gravações no mesmo instante, em dois aparelhos, passam as duas pela conferência; pôr uma versão na carteira se isso aparecer.
/** Refaz as contas da carteira com a mudança. Só recusa se ela criar um problema: um que já estava lá não pode impedir o conserto. */
async function confere(c: C, muda: (movs: Movimentacao[]) => Movimentacao[]) {
  const id = Number(c.req.param("id")), db = c.env.DB;
  const [dela, lidas, lidos] = await db.batch([
    db.prepare("SELECT id FROM carteira WHERE id = ? AND usuario_id = ?").bind(id, c.get("dono")),
    db.prepare("SELECT * FROM movimentacao WHERE carteira_id = ?").bind(id),
    db.prepare("SELECT * FROM titulo WHERE carteira_id = ?").bind(id),
  ]);
  if (!dela.results.length) throw falha(404, "Esta carteira não existe mais. Atualize a página.");
  const titulos = lidos.results as Titulo[], antes = [...(lidas.results as Movimentacao[]), ...titulos.flatMap(movsDe)], { problema } = resume(muda(antes));
  if (problema && !resume(antes).problema) throw falha(409, problema);
  return { id, quantas: lidas.results.length, quantos: titulos.length };
}
const SUMIU = "Esta movimentação não existe mais. Atualize a página.";

carteiras.post("/carteiras/:id/movimentacoes", async (c) => {
  const m = await movimentacao(c), { id, quantas } = await confere(c, (movs) => [...movs, { ...m, id: Infinity }]);
  if (quantas >= MOVIMENTACOES) throw falha(400, `Cada carteira guarda até ${MOVIMENTACOES.toLocaleString("pt-BR")} movimentações.`);
  await c.env.DB.prepare("INSERT INTO movimentacao (carteira_id, tipo, codigo, data, quantidade, valor, taxas) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, m.tipo, m.codigo, m.data, m.quantidade, m.valor, m.taxas).run();
  return c.body(null, 204);
});
/** Várias de uma vez, vindas de um documento: ou entram todas, ou nenhuma. O D1 grátis aceita 50 comandos por pedido, e cada uma gasta um para conferir o ativo. */
carteiras.post("/carteiras/:id/movimentacoes/varias", async (c) => {
  const { lista } = await corpo(c);
  if (!Array.isArray(lista) || !lista.length || lista.length > 40) throw falha(400, "Dá para registrar de 1 a 40 movimentações por vez.");
  const novas: Omit<Movimentacao, "id">[] = [];
  for (const l of lista) novas.push(await movimentacao(c, Object(l)));
  const { id, quantas } = await confere(c, (movs) => [...movs, ...novas.map((m, i) => ({ ...m, id: 1e12 + i }))]);
  if (quantas + novas.length > MOVIMENTACOES) throw falha(400, `Cada carteira guarda até ${MOVIMENTACOES.toLocaleString("pt-BR")} movimentações.`);
  await c.env.DB.prepare("INSERT INTO movimentacao (carteira_id, tipo, codigo, data, quantidade, valor, taxas) SELECT ?1, value ->> 'tipo', value ->> 'codigo', value ->> 'data', value ->> 'quantidade', value ->> 'valor', value ->> 'taxas' FROM json_each(?2) ORDER BY key").bind(id, JSON.stringify(novas)).run();
  return c.body(null, 204);
});
carteiras.put("/carteiras/:id/movimentacoes/:mov", async (c) => {
  const m = await movimentacao(c), mov = Number(c.req.param("mov")), { id } = await confere(c, (movs) => movs.map((x) => (x.id === mov ? { ...m, id: mov } : x)));
  achou(await c.env.DB.prepare("UPDATE movimentacao SET tipo = ?, codigo = ?, data = ?, quantidade = ?, valor = ?, taxas = ? WHERE id = ? AND carteira_id = ?").bind(m.tipo, m.codigo, m.data, m.quantidade, m.valor, m.taxas, mov, id).run(), SUMIU);
  return c.body(null, 204);
});
carteiras.delete("/carteiras/:id/movimentacoes/:mov", async (c) => {
  const mov = Number(c.req.param("mov")), { id } = await confere(c, (movs) => movs.filter((x) => x.id !== mov));
  achou(await c.env.DB.prepare("DELETE FROM movimentacao WHERE id = ? AND carteira_id = ?").bind(mov, id).run(), SUMIU);
  return c.body(null, 204);
});

/** `fim` e `recebido` andam juntos: os dois vazios é um título que ainda rende. */
async function titulo(c: C): Promise<Omit<Titulo, "id">> {
  const { nome, tipo, indice, taxa, valor, inicio, vencimento, diaria, isento, fim, recebido, meta } = await corpo(c);
  if (typeof nome !== "string" || !nome.trim() || nome.trim().length > 60) throw falha(400, "Dê um nome de até 60 letras para o título, como o do banco.");
  if (typeof tipo !== "string" || !Object.hasOwn(TITULOS, tipo)) throw falha(400, "Escolha o tipo do título.");
  if (typeof indice !== "string" || !Object.hasOwn(RENDE, indice)) throw falha(400, "Escolha como o título rende.");
  if (!dataCerta(inicio) || inicio < "1994-07-01" || inicio > hoje()) throw falha(400, "Escolha uma data de aplicação entre julho de 1994 e hoje.");
  if (!dataCerta(vencimento) || vencimento <= inicio || vencimento > "2100") throw falha(400, "O vencimento precisa ser depois da aplicação.");
  if (meta != null && !(await c.env.DB.prepare("SELECT 1 FROM meta WHERE id = ? AND usuario_id = ?").bind(Number(meta), c.get("dono")).first())) throw falha(404, "Este cofrinho já não existe. Atualize a página.");
  const resgatou = fim != null;
  if (resgatou && (!dataCerta(fim) || fim < inicio || fim > hoje())) throw falha(400, "Escolha uma data de resgate entre a aplicação e hoje.");
  if (indice !== "pre") {
    const serie = indice === "ipca" ? "IPCA" : "CDI", desde = await c.env.DB.prepare("SELECT ano || '-' || (SELECT min(key) FROM json_each(dias)) AS dia FROM serie WHERE codigo = ? ORDER BY ano LIMIT 1").bind(serie).first<string>("dia");
    if (!desde) throw falha(400, `O ${serie} ainda não foi coletado.`);
    if (soma(inicio, 5) < desde) throw falha(400, `O Beevest tem o ${serie} só a partir de ${diaBr(desde)}. Use uma aplicação desde então.`); // a folga é a do feriado de ano novo
  }
  return {
    nome: nome.trim().replace(/\s+/g, " "), tipo: tipo as Titulo["tipo"], indice: indice as Titulo["indice"], inicio, vencimento,
    taxa: n(taxa, "a taxa", 0, 1000), valor: n(valor, "o valor aplicado", 0.01), diaria: diaria === true, isento: isento === true,
    fim: resgatou ? (fim as string) : null, recebido: resgatou ? n(recebido, "o valor recebido", 0) : null, meta: meta == null ? null : Number(meta),
  };
}
const COLUNAS = ["nome", "tipo", "indice", "taxa", "valor", "inicio", "vencimento", "diaria", "isento", "fim", "recebido", "meta"] as const;
const valores = (t: Omit<Titulo, "id">) => COLUNAS.map((k) => (typeof t[k] === "boolean" ? Number(t[k]) : t[k]));
const SUMIDO = "Este título não existe mais. Atualize a página.";

carteiras.post("/carteiras/:id/titulos", async (c) => {
  const t = await titulo(c), { id, quantos } = await confere(c, (movs) => [...movs, ...movsDe({ ...t, id: 0 })]);
  if (quantos >= TITULOS_DELA) throw falha(400, `Cada carteira guarda até ${TITULOS_DELA} títulos.`);
  await c.env.DB.prepare(`INSERT INTO titulo (carteira_id, ${COLUNAS}) VALUES (?, ${COLUNAS.map(() => "?")})`).bind(id, ...valores(t)).run();
  return c.body(null, 204);
});
carteiras.put("/carteiras/:id/titulos/:titulo", async (c) => {
  const t = await titulo(c), qual = Number(c.req.param("titulo")), { id } = await confere(c, (movs) => [...sem(movs, qual), ...movsDe({ ...t, id: qual })]);
  achou(await c.env.DB.prepare(`UPDATE titulo SET ${COLUNAS.map((k) => `${k} = ?`)} WHERE id = ? AND carteira_id = ?`).bind(...valores(t), qual, id).run(), SUMIDO);
  return c.body(null, 204);
});
carteiras.delete("/carteiras/:id/titulos/:titulo", async (c) => {
  const qual = Number(c.req.param("titulo")), { id } = await confere(c, (movs) => sem(movs, qual));
  achou(await c.env.DB.prepare("DELETE FROM titulo WHERE id = ? AND carteira_id = ?").bind(qual, id).run(), SUMIDO);
  return c.body(null, 204);
});
const sem = (movs: Movimentacao[], titulo: number) => movs.filter((m) => m.codigo !== codigoDe(titulo));
