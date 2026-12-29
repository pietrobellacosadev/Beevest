import { Hono } from "hono";
import { type Env, soDono } from "./base.ts";

/** Os dados são públicos, mas só para quem entrou: cada busca lê milhares de linhas, e um programa de fora gastaria em minutos a cota do dia do banco, que é de todos. */
export const mercado = new Hono<{ Bindings: Env; Variables: { dono: number } }>();
mercado.use(soDono, async (c, next) => { await next(); if (c.res.ok) c.header("Cache-Control", "private, max-age=300"); });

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
    db.prepare(`SELECT json_group_array(json_object('codigo', codigo, 'com', com, 'tipo', tipo, 'valor', valor, 'pagamento', pagamento)) AS texto FROM provento WHERE ${DELES} AND com >= CAST(?2 AS INTEGER) || '-01-01'`).bind(codigos, desde),
    db.prepare(`SELECT json_group_array(json_object('codigo', codigo, 'data', data, 'tipo', tipo, 'fator', fator)) AS texto FROM evento WHERE ${DELES} AND data >= CAST(?2 AS INTEGER) || '-01-01'`).bind(codigos, desde),
  ]);
  const porCodigo = [...Map.groupBy(series.results, (s) => s.codigo)].map(([codigo, anos]) => `${JSON.stringify(codigo)}:{${anos.map((s) => `"${s.ano}":${s.texto}`)}}`);
  return c.body(`{"series":{${porCodigo}},"proventos":${proventos.results[0].texto},"eventos":${eventos.results[0].texto}}`, 200, { "content-type": "application/json" });
});

const VIVO = "data >= (SELECT date(max(data), '-10 day') FROM ativo WHERE tipo = 'acao')";
const COTACAO = "json_object('codigo', codigo, 'tipo', tipo, 'nome', nome, 'valor', valor, 'data', data, 'volume', volume, 'vencimento', vencimento, 'taxa', taxa, 'dia', dia, 'semana', semana, 'mes', mes, 'ano', ano)";
/** O que os filtros da tela juntam. */
const TIPOS_DA_TELA: Record<string, string> = { fii: "fii,fiagro", indicadores: "indice,moeda,juros,inflacao,expectativa" };
/** Os mil mais negociados de um tipo ou, com `codigos`, os pedidos. */
mercado.get("/cotacoes", async (c) => {
  const tipo = c.req.query("tipo") ?? "", codigos = c.req.query("codigos");
  const texto = await c.env.DB.prepare(`SELECT json_group_array(${COTACAO}) AS texto FROM (SELECT * FROM ativo WHERE ${codigos === undefined ? `tipo IN (SELECT value FROM json_each(?1)) ${tipo === "indicadores" ? "" : `AND ${VIVO}`}` : "codigo IN (SELECT value FROM json_each(?1))"} ORDER BY volume DESC, vencimento, codigo LIMIT 1000)`)
    .bind(JSON.stringify(codigos === undefined ? (TIPOS_DA_TELA[tipo] ?? tipo).split(",") : codigos.split("|"))).first<string>("texto");
  return c.body(texto ?? "[]", 200, { "content-type": "application/json" });
});

/** Os indicadores de todas as ações ou de todos os FIIs, na ordem de motor/radar.ts. */
mercado.get("/radar", async (c) => c.body(await c.env.DB.prepare("SELECT lista FROM radar WHERE tipo = ?").bind(c.req.query("tipo") ?? "").first<string>("lista") ?? "{}", 200, { "content-type": "application/json" }));

/** As 300 mais novas. */
mercado.get("/noticias", async (c) => c.json((await c.env.DB.prepare("SELECT url, titulo, fonte, em FROM noticia ORDER BY em DESC LIMIT 300").all()).results));

/** As divulgações do IBGE, do último ano em diante. */
mercado.get("/agenda", async (c) => c.json((await c.env.DB.prepare("SELECT data, titulo FROM agenda WHERE data >= date('now', '-1 year') ORDER BY data").all()).results));

/** O setor e os balanços dos últimos anos das empresas donas destes códigos. PETR3 e PETR4 têm os mesmos. */
mercado.get("/fundamentos", async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT json_quote(a.codigo) || ':' || json_object('setor', e.setor, 'balancos', json((SELECT json_group_array(json_object('fim', fim, 'inicio', inicio, 'receita', receita, 'lucro', lucro, 'patrimonio', patrimonio, 'acoes', acoes) ORDER BY fim DESC) FROM balanco WHERE cnpj = e.cnpj))) AS texto
    FROM ativo a JOIN empresa e ON e.raiz = substr(a.codigo, 1, 4) WHERE a.tipo = 'acao' AND a.codigo IN (SELECT value FROM json_each(?))`)
    .bind(JSON.stringify((c.req.query("codigos") ?? "").split("|").slice(0, 10))).all<{ texto: string }>();
  return c.body(`{${results.map((r) => r.texto)}}`, 200, { "content-type": "application/json" });
});
