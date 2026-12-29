import { Hono } from "hono";
import type { Env } from "./base.ts";

/** Dados públicos, iguais para todo mundo: não pedem conta. */
export const mercado = new Hono<{ Bindings: Env }>();
mercado.use(async (c, next) => { await next(); if (c.res.ok) c.header("Cache-Control", "public, max-age=300"); });

/** O que dá para ter na carteira: fora os índices, os juros, as moedas e as expectativas, que são só para consulta. */
export const NEGOCIAVEIS = "('acao', 'fii', 'fiagro', 'etf', 'bdr', 'fundo', 'cripto', 'tesouro')";

const NOME = [" ", "-", ".", "/", "&", "+", "(", ")"].reduce((sql, sinal) => `replace(${sql}, '${sinal}', '')`, "nome");
/** A B3 grava os nomes sem acento e às vezes sem espaço (ITAUUNIBANCO): a comparação ignora espaços e sinais. O que parou de ser negociado vai para o fim. */
mercado.get("/ativos", async (c) => {
  const busca = (c.req.query("busca") ?? "").normalize("NFD").replace(/[^a-z0-9]/gi, "").slice(0, 40);
  if (!busca) return c.json([]);
  const { results } = await c.env.DB.prepare(`SELECT codigo, tipo, nome, valor, data FROM ativo WHERE tipo IN ${NEGOCIAVEIS} AND (codigo LIKE ?1 || '%' OR ${NOME} LIKE '%' || ?1 || '%')
    ORDER BY codigo = upper(?1) DESC, data >= (SELECT date(max(data), '-30 day') FROM ativo WHERE tipo = 'acao') DESC, codigo LIKE ?1 || '%' DESC, volume DESC, vencimento LIMIT 20`).bind(busca).all();
  return c.json(results);
});
/** O fechamento do dia, ou do último antes dele: fim de semana e feriado não têm pregão. */
mercado.get("/preco", async (c) => {
  const codigo = c.req.query("codigo") ?? "", dia = c.req.query("dia") ?? "", ano = Number(dia.slice(0, 4));
  const { results } = await c.env.DB.prepare("SELECT ano, dias FROM serie WHERE codigo = ? AND ano IN (?, ?) ORDER BY ano DESC").bind(codigo, ano, ano - 1).all<{ ano: number; dias: string }>();
  for (const s of results) {
    const dias: Record<string, number> = JSON.parse(s.dias), ultimo = Object.keys(dias).filter((d) => `${s.ano}-${d}` <= dia).sort().at(-1);
    if (ultimo) return c.json(Date.parse(dia) - Date.parse(`${s.ano}-${ultimo}`) <= 10 * 864e5 ? { valor: dias[ultimo], data: `${s.ano}-${ultimo}` } : null);
  }
  return c.json(null);
});

/** Os preços, os proventos e os desdobramentos de alguns ativos. O banco já devolve tudo em JSON e aqui só se emenda o texto: abrir e fechar dez anos de preços gastaria o tempo do plano grátis. */
mercado.get("/historico", async (c) => {
  const codigos = JSON.stringify((c.req.query("codigos") ?? "").split("|").slice(0, 40)), desde = Number(c.req.query("desde")) || 0, db = c.env.DB, DELES = "codigo IN (SELECT value FROM json_each(?1))";
  const [series, proventos, eventos] = await db.batch<{ codigo: string; ano: number; texto: string }>([
    db.prepare(`SELECT codigo, ano, dias AS texto FROM serie WHERE ${DELES} AND ano >= ?2`).bind(codigos, desde),
    db.prepare(`SELECT json_group_array(json_object('codigo', codigo, 'com', com, 'tipo', tipo, 'valor', valor, 'pagamento', pagamento)) AS texto FROM provento WHERE ${DELES} AND com >= ?2 || '-01-01'`).bind(codigos, desde),
    db.prepare(`SELECT json_group_array(json_object('codigo', codigo, 'data', data, 'tipo', tipo, 'fator', fator)) AS texto FROM evento WHERE ${DELES} AND data >= ?2 || '-01-01'`).bind(codigos, desde),
  ]);
  const porCodigo = [...Map.groupBy(series.results, (s) => s.codigo)].map(([codigo, anos]) => `${JSON.stringify(codigo)}:{${anos.map((s) => `"${s.ano}":${s.texto}`)}}`);
  return c.body(`{"series":{${porCodigo}},"proventos":${proventos.results[0].texto},"eventos":${eventos.results[0].texto}}`, 200, { "content-type": "application/json" });
});
