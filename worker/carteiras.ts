import { type Context, Hono } from "hono";
import { type Ativo, hoje, type Movimentacao, resume, semAtivo, TIPOS, type Tipo } from "../motor/carteira.ts";
import { type Env, falha, sessao } from "./base.ts";

type C = Context<{ Bindings: Env; Variables: { dono: number } }>;
/** O que dá para ter na carteira: fora os índices, os juros, as moedas e as expectativas, que são só para consulta. */
const NEGOCIAVEIS = "('acao', 'fii', 'fiagro', 'etf', 'bdr', 'fundo', 'cripto', 'tesouro')";
const CARTEIRAS = 30, MOVIMENTACOES = 5_000;

export const carteiras = new Hono<{ Bindings: Env; Variables: { dono: number } }>();
for (const rota of ["/carteiras/*", "/ativos", "/preco"]) carteiras.use(rota, async (c, next) => {
  // O navegador diz de quem é a tela: em outra aba, a pessoa pode ter entrado em outra conta, e a compra iria parar nela.
  const dono = await c.env.DB.prepare("SELECT usuario_id FROM sessao JOIN usuario ON usuario.id = usuario_id WHERE hash = ?1 AND vence_em > unixepoch() AND (?2 IS NULL OR email = ?2)").bind(await sessao(c), decodeURIComponent(c.req.header("conta") ?? "") || null).first<number>("usuario_id");
  if (!dono) throw falha(401, "Sua entrada venceu. Entre de novo em Minha conta.");
  c.set("dono", dono);
  await next();
});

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
  const [lista, movs, ativos] = await db.batch([
    db.prepare("SELECT id, nome, simulada FROM carteira WHERE usuario_id = ? ORDER BY id").bind(dono),
    db.prepare(`SELECT movimentacao.* ${DELE}`).bind(dono),
    db.prepare(`SELECT codigo, tipo, nome, valor, data FROM ativo WHERE codigo IN (SELECT codigo ${DELE})`).bind(dono),
  ]);
  const de = Map.groupBy(movs.results as (Movimentacao & { carteira_id: number })[], (m) => m.carteira_id);
  return c.json({
    carteiras: (lista.results as { id: number; nome: string; simulada: number }[]).map((k) => ({ ...k, simulada: !!k.simulada, movimentacoes: (de.get(k.id) ?? []).map(({ carteira_id, ...m }) => m) })),
    ativos: Object.fromEntries((ativos.results as Ativo[]).map((a) => [a.codigo, a])),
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

async function movimentacao(c: C): Promise<Omit<Movimentacao, "id">> {
  const { tipo, codigo, data, quantidade, valor, taxas } = await corpo(c);
  if (!TIPOS.includes(tipo as Tipo)) throw falha(400, "Escolha o tipo da movimentação.");
  if (typeof data !== "string" || !/^\d{4}-\d\d-\d\d$/.test(data) || new Date(`${data}T12:00Z`).toJSON()?.slice(0, 10) !== data || data < "1994-07-01" || data > hoje()) throw falha(400, "Escolha uma data entre julho de 1994, quando o real começou, e hoje.");
  const n = (v: unknown, nome: string, minimo: number) => {
    if (typeof v !== "number" || !(v >= minimo && v <= 1e10)) throw falha(400, `Confira ${nome}.`);
    return v;
  };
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
  const [dela, lidas] = await db.batch([
    db.prepare("SELECT id FROM carteira WHERE id = ? AND usuario_id = ?").bind(id, c.get("dono")),
    db.prepare("SELECT * FROM movimentacao WHERE carteira_id = ?").bind(id),
  ]);
  if (!dela.results.length) throw falha(404, "Esta carteira não existe mais. Atualize a página.");
  const antes = lidas.results as Movimentacao[], { problema } = resume(muda(antes));
  if (problema && !resume(antes).problema) throw falha(409, problema);
  return { id, quantas: antes.length };
}
const SUMIU = "Esta movimentação não existe mais. Atualize a página.";

carteiras.post("/carteiras/:id/movimentacoes", async (c) => {
  const m = await movimentacao(c), { id, quantas } = await confere(c, (movs) => [...movs, { ...m, id: Infinity }]);
  if (quantas >= MOVIMENTACOES) throw falha(400, `Cada carteira guarda até ${MOVIMENTACOES.toLocaleString("pt-BR")} movimentações.`);
  await c.env.DB.prepare("INSERT INTO movimentacao (carteira_id, tipo, codigo, data, quantidade, valor, taxas) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, m.tipo, m.codigo, m.data, m.quantidade, m.valor, m.taxas).run();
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

const NOME = [" ", "-", ".", "/", "&", "+", "(", ")"].reduce((sql, sinal) => `replace(${sql}, '${sinal}', '')`, "nome");
/** A B3 grava os nomes sem acento e às vezes sem espaço (ITAUUNIBANCO): a comparação ignora espaços e sinais. O que parou de ser negociado vai para o fim. */
carteiras.get("/ativos", async (c) => {
  const busca = (c.req.query("busca") ?? "").normalize("NFD").replace(/[^a-z0-9]/gi, "").slice(0, 40);
  if (!busca) return c.json([]);
  const { results } = await c.env.DB.prepare(`SELECT codigo, tipo, nome, valor, data FROM ativo WHERE tipo IN ${NEGOCIAVEIS} AND (codigo LIKE ?1 || '%' OR ${NOME} LIKE '%' || ?1 || '%')
    ORDER BY codigo = upper(?1) DESC, data >= (SELECT date(max(data), '-30 day') FROM ativo WHERE tipo = 'acao') DESC, codigo LIKE ?1 || '%' DESC, volume DESC, vencimento LIMIT 20`).bind(busca).all();
  return c.json(results);
});
/** O fechamento do dia, ou do último antes dele: fim de semana e feriado não têm pregão. */
carteiras.get("/preco", async (c) => {
  const codigo = c.req.query("codigo") ?? "", dia = c.req.query("dia") ?? "", ano = Number(dia.slice(0, 4));
  const { results } = await c.env.DB.prepare("SELECT ano, dias FROM serie WHERE codigo = ? AND ano IN (?, ?) ORDER BY ano DESC").bind(codigo, ano, ano - 1).all<{ ano: number; dias: string }>();
  for (const s of results) {
    const dias: Record<string, number> = JSON.parse(s.dias), ultimo = Object.keys(dias).filter((d) => `${s.ano}-${d}` <= dia).sort().at(-1);
    if (ultimo) return c.json(Date.parse(dia) - Date.parse(`${s.ano}-${ultimo}`) <= 10 * 864e5 ? { valor: dias[ultimo], data: `${s.ano}-${ultimo}` } : null);
  }
  return c.json(null);
});
