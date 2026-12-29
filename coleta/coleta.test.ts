import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { deflateRawSync } from "node:zlib";
import { abreZip, csv, linhas } from "./baixa.ts";
import { confereSql } from "../worker/alertas.ts";
import { Colheita } from "./banco.ts";
import { acoesDe, codigoDoIsin, cotacao, divulgacao, fatorDe, FONTES, lancaConta, lucroDe, nomeDoTitulo, feed, interessa } from "./fontes.ts";

// Linhas de verdade do arquivo da B3 de 28/12/2026.
const PETR4 = "012026122802PETR4       010PETROBRAS   PN  EDJ N2   R$  000000000410400000000041690000000004091000000000413700000000041630000000004163000000000416428494000000000048807000000000201953581300000000000000009999123100000010000000000000BRPETRACNPR6232";
const PETR4F = "012026122896PETR4F      020PETROBRAS   PN  EDJ N2   R$  000000000410900000000041710000000004095000000000412800000000041600000000004160000000000416221517000000000000167784000000000692724962000000000000009999123100000010000000000000BRPETRACNPR6232";
const RAIZ44 = "012026122802RAIZ44      010RAIZEN      UNT/    N2   R$  000000000174100000000018550000000001666000000000182200000000018020000000001802000000000184921835000000000152053100000000002770665335000000000000009999123100001000000000000000BRRAIZCDAM13100";

test("lê o fechamento da B3, por ação mesmo quando o papel é cotado por lote", () => {
  assert.deepEqual(cotacao(PETR4), { data: "2026-12-28", valor: 41.63, ativo: { codigo: "PETR4", tipo: "acao", nome: "PETROBRAS PN", volume: 2019535813 } });
  assert.equal(cotacao(RAIZ44)?.valor, 0.1802);
  assert.equal(cotacao(PETR4F), undefined, "o fracionário é o mesmo papel");
  const tipo = (bdi: string, papel: string, classe = "CI ") => cotacao(PETR4.slice(0, 10) + bdi + PETR4.slice(12, 27) + papel.padEnd(12) + classe + PETR4.slice(42))?.ativo.tipo;
  assert.deepEqual(["ISHARES BOVA", "TREND INFRA", "KINEA INFRAF", "ISENTO MAR29", "FI AGRO FYTO"].map((p) => tipo("14", p)), ["etf", "etf", "fundo", "fundo", "fiagro"]);
  assert.equal(tipo("02", "FACEBOOK", "DRN"), "bdr");
  assert.equal(tipo("05", "JBS", "ON "), "acao", "a ação sob sanção continua negociada");
});

async function junta<T>(g: AsyncIterable<T>) {
  const tudo: T[] = [];
  for await (const x of g) tudo.push(x);
  return tudo;
}
function fazZip(arquivos: Record<string, string>) {
  const corpo: Buffer[] = [], indices: Buffer[] = [], fim = Buffer.alloc(22);
  let onde = 0;
  for (const [nome, texto] of Object.entries(arquivos)) {
    const dados = deflateRawSync(Buffer.from(texto, "latin1")), local = Buffer.alloc(30), indice = Buffer.alloc(46);
    local.writeUInt16LE(nome.length, 26);
    indice.writeUInt16LE(8, 10); indice.writeUInt32LE(dados.length, 20); indice.writeUInt16LE(nome.length, 28); indice.writeUInt32LE(onde, 42);
    corpo.push(local, Buffer.from(nome), dados);
    indices.push(indice, Buffer.from(nome));
    onde += 30 + nome.length + dados.length;
  }
  fim.write("PK\x05\x06", "latin1"); fim.writeUInt16LE(indices.length / 2, 10); fim.writeUInt32LE(onde, 16);
  return Buffer.concat([...corpo, ...indices, fim]);
}

test("abre o ZIP com os acentos certos e acusa o que veio cortado", async () => {
  const zip = fazZip({ "a.csv": "NOME;VALOR\r\nAção;1\r\nponto;e vírgula;2\r\nFim;3" }), texto = abreZip(zip).get("a.csv")!;
  assert.deepEqual(await junta(csv(linhas(texto))), [{ NOME: "Ação", VALOR: "1" }, { NOME: "Fim", VALOR: "3" }]);
  assert.throws(() => abreZip(zip.subarray(0, -30)));
  await assert.rejects(junta(linhas(texto.subarray(0, -5))));
});

const conta = (muda: object) => ({ CNPJ_CIA: "1", DT_REFER: "2026-09-30", VERSAO: "1", ESCALA_MOEDA: "MIL", ORDEM_EXERC: "ÚLTIMO", DT_INI_EXERC: "2026-01-01", CD_CONTA: "3.01", DS_CONTA: "Receita", VL_CONTA: "100", ...muda });

test("do balanço, fica o acumulado do ano, da versão mais nova", () => {
  for (const ordem of [[0, 1, 2, 3], [3, 2, 1, 0]]) {
    const r = new Map(), contas = [conta({ VL_CONTA: "90" }), conta({ VERSAO: "2" }), conta({ VERSAO: "2", DT_INI_EXERC: "2026-07-01", VL_CONTA: "40" }), conta({ VERSAO: "2", ORDEM_EXERC: "PENÚLTIMO", VL_CONTA: "80" })];
    for (const i of ordem) lancaConta(r, contas[i]);
    assert.equal(r.get("1 2026-09-30").receita, 100_000);
    assert.equal(r.get("1 2026-09-30").inicio, "2026-01-01");
  }
});

test("troca o lucro digitado errado pelo do balanço individual, só quando ele fecha a conta", () => {
  const b = (lucro: number, lucroTotal: number, lucroMinoritarios = 0) => ({ versao: 1, lucro, lucroTotal, lucroMinoritarios });
  assert.equal(lucroDe(b(151, 311_392), b(0, 311_544)), 311_544); // Intelbras
  assert.equal(lucroDe(b(6111.7, 8104, 132.5), b(0, 7382.8)), 6111.7); // Santander: o errado é o total
  assert.equal(lucroDe(b(0, 282_726), b(0, 1)), 282_726);
});

test("descobre se as ações vieram em unidades ou em milhares", () => {
  assert.equal(acoesDe(12_888_732_761, 124.858e9, 9.69, 504.698e9), 12_888_732_761); // Petrobras, em unidades
  assert.equal(acoesDe(11_022_026, 35.842e9, 3.25, 229.27e9), 11_022_026_000); // Itaú, em milhares
  assert.equal(acoesDe(11_587_654_666, 14.67e9, 0, 85.1e9), 11_587_654_666); // BTG, sem o lucro por ação
  assert.equal(acoesDe(651_073, 1.26e9, 1945.65, 5.67e9), undefined); // CBA: uma prova desmente a outra
  assert.equal(acoesDe(31_534_419_400, -91.888e6, -0.32053, 748.69e6), undefined); // IMC: cem vezes mais
  assert.equal(acoesDe(0, 1, 1, 1), undefined);
});

test("em janeiro, ainda guarda os números de dezembro dos FIIs, no código em que o fundo é negociado", async (t) => {
  const geral = "CNPJ_Fundo_Classe;Codigo_ISIN;Segmento_Atuacao\n28.729.197/0001-13;BRCVBICTF001;Papel", mes = "CNPJ_Fundo_Classe;Data_Referencia;Total_Numero_Cotistas;Valor_Patrimonial_Cotas;Percentual_Dividend_Yield_Mes\n28.729.197/0001-13;2026-12-01;9;93.5;-20.7";
  t.mock.method(globalThis, "fetch", async (url: string) => (url.endsWith("_2026.zip") ? new Response(fazZip({ "x_geral_2026.csv": geral, "x_complemento_2026.csv": mes })) : new Response(null, { status: 404 })));
  const c = new Colheita();
  await FONTES.fiis(c, { desde: "2027-01-05", hoje: "2027-01-15" }, () => []);
  const sql = c.paraSql("fiis", 1);
  assert.match(sql, /'PCIP11 patrimonio',2026,'\{"12-01":93\.5\}'/);
  assert.doesNotMatch(sql, /rendimento/, "-2.070% no mês é erro de quem preencheu");
});

test("lê proventos e desdobramentos da B3, inclusive os antigos", async (t) => {
  assert.deepEqual(["BRPETRACNPR6", "BRPETRACNOR9", "BRUSIMACNPA6", "BRTAEECDAM10", "BRSANBCDAM13", "BRHGLGCTF004", "BRHGLGR26M17", "BRBBASA04OR8"].map(codigoDoIsin), ["PETR4", "PETR3", "USIM5", "TAEE11", "SANB11", "HGLG11", "", ""]);
  assert.deepEqual([fatorDe("DESDOBRAMENTO", 100), fatorDe("BONIFICACAO", 3), fatorDe("GRUPAMENTO", 0.1)], [2, 1.03, 0.1]);
  const d = (rate: string, paymentDate: string, label = "DIVIDENDO") => ({ isinCode: "BRPETRACNPR6", rate, label, lastDatePrior: "21/12/2026", paymentDate });
  const suplemento = [{ tradingName: "PETROBRAS ", cashDividends: [d("0,50000000000", "22/03/2027"), d("0,25", "22/02/2027"), d("9", "22/02/2027", "RESTITUICAO")], stockDividends: [{ isinCode: "BRPETRACNPR6", assetIssued: "BRPETRACNPR6", factor: "100,00000000000", label: "DESDOBRAMENTO", lastDatePrior: "25/04/2025" }, { isinCode: "BRPETRACNPR6", assetIssued: "BRPETRACNPA5", factor: "26,00000000000", label: "BONIFICACAO", lastDatePrior: "26/04/2025" }] }];
  // Duas páginas, com uma ação ON antiga demais antes das PN.
  const antigos = (n: number) => ({ page: { totalPages: 2 }, results: n === 1 ? [{ typeStock: "ON", valueCash: "5", corporateAction: "DIVIDENDO", lastDatePriorEx: "10/05/2019", quotedPerShares: "1" }] : [["21/12/2026", "7"], ["10/05/2025", "1.000,5"], ["10/05/2020", "3"]].map(([lastDatePriorEx, valueCash]) => ({ typeStock: "PN", valueCash, corporateAction: "JRS CAP PROPRIO", lastDatePriorEx, quotedPerShares: "1" })) });
  t.mock.method(globalThis, "fetch", async (url: string) => (url.includes("CashDividends") ? Response.json(antigos(JSON.parse(atob(url.split("/").at(-1)!)).pageNumber)) : url.includes("Funds") ? new Response("") : Response.json(JSON.stringify(suplemento))));
  const c = new Colheita();
  await FONTES.proventos(c, { desde: "2025-01-01", hoje: "2026-12-29" }, <T>() => [{ codigo: "PETR4", tipo: "acao" }, { codigo: "HGLG11", tipo: "fii" }] as T[]);
  const sql = c.paraSql("proventos", 1);
  assert.match(sql, /'PETR4','2026-12-21','dividendo',0,0.25,'2027-02-22'.*'PETR4','2026-12-21','dividendo',1,0.5,'2027-03-22'.*'PETR4','2025-05-10','jcp',0,1000.5,NULL\) ON/s);
  assert.doesNotMatch(sql, /2019|2020|,7,|,9,|1\.26/, "nem o de antes do período, nem o repetido, nem o que não é provento");
  assert.match(sql, /'PETR4','2025-04-25','desdobramento',2/);
});

test("dá aos títulos o nome da vitrine do Tesouro", () => {
  assert.equal(nomeDoTitulo("Tesouro IPCA+", "2035-05-15"), "Tesouro IPCA+ 2035");
  assert.equal(nomeDoTitulo("Tesouro Renda+ Aposentadoria Extra", "2064-12-15"), "Tesouro Renda+ 2045");
  assert.equal(nomeDoTitulo("Tesouro Educa+", "2035-12-15"), "Tesouro Educa+ 2031");
});

test("grava sem repetir, soma os dias novos e não troca o valor de hoje pelo de ontem", () => {
  const db = new DatabaseSync(":memory:");
  for (const m of readdirSync("db/migrations").sort()) db.exec(readFileSync(`db/migrations/${m}`, "utf8"));
  const coleta = (data: string, valor: number, volume: number) => {
    const c = new Colheita();
    c.ativo(data, { codigo: "D'OR3", tipo: "acao", nome: "Rede D'Or", volume }, valor);
    c.empresa("D'OR", "6047087000139", "Saúde");
    c.balanco({ cnpj: "06047087000139", fim: "2026-09-30", inicio: "2026-01-01", lucro: valor });
    db.exec(c.paraSql("b3", 1));
  };
  const escritas = () => db.prepare("SELECT total_changes() AS n").get()!.n;
  coleta("2026-12-28", 41.63, 10);
  const antes = escritas();
  coleta("2026-12-28", 41.63, 10);
  assert.equal(escritas(), antes, "a segunda vez não escreve nada");
  coleta("2026-12-23", 41.04, 20);
  assert.deepEqual({ ...db.prepare("SELECT valor, data, volume FROM ativo").get() }, { valor: 41.63, data: "2026-12-28", volume: 10 });
  assert.deepEqual(JSON.parse(db.prepare("SELECT dias FROM serie").get()!.dias as string), { "12-28": 41.63, "12-23": 41.04 });
  assert.equal(db.prepare("SELECT cnpj FROM empresa").get()!.cnpj, "06047087000139");
  assert.equal(db.prepare("SELECT ate FROM coleta").get()!.ate, "2026-12-28");
  assert.throws(() => new Colheita().paraSql("b3", 1), /nenhum valor/);
  assert.throws(() => new Colheita().anota("X", "2026-12-28", NaN));
});

test("as variações descontam desdobramentos e ignoram quem parou de ser negociado", () => {
  const db = new DatabaseSync(":memory:");
  for (const f of ["0001_conta", "0003_mercado", "0005_proventos", "0006_mercado"]) db.exec(readFileSync(`db/migrations/${f}.sql`, "utf8"));
  const poe = (codigo: string, tipo: string, dias: Record<string, number>) => {
    const ultimo = Object.keys(dias).sort().at(-1)!;
    db.prepare("INSERT INTO ativo (codigo, tipo, nome, valor, data) VALUES (?, ?, ?, ?, ?)").run(codigo, tipo, codigo, dias[ultimo], ultimo);
    for (const [ano, lista] of Map.groupBy(Object.entries(dias), ([d]) => d.slice(0, 4))) db.prepare("INSERT INTO serie VALUES (?, ?, ?)").run(codigo, +ano, JSON.stringify(Object.fromEntries(lista.map(([d, v]) => [d.slice(5), v]))));
  };
  poe("PETR4", "acao", { "2025-12-30": 10, "2026-12-04": 16, "2026-12-07": 18, "2026-12-29": 20, "2027-01-04": 11, "2027-01-05": 12.1 });
  poe("VELHA3", "acao", { "2024-01-02": 1, "2024-01-03": 2 });
  poe("PARADA3", "acao", { "2026-11-03": 4, "2027-01-05": 5 });
  poe("NOVA3", "acao", { "2027-01-05": 5 });
  poe("CDI", "juros", { "2027-01-04": 1, "2027-01-05": 2 });
  poe("ONTEM3", "acao", { "2026-12-29": 4, "2027-01-04": 5 });
  poe("BKNG34", "bdr", { "2026-01-02": 120, "2026-12-04": 100, "2026-12-29": 5, "2027-01-05": 6 }); // um grupamento que a B3 não lista
  db.exec("UPDATE ativo SET dia = 0.5, ano = 9 WHERE codigo = 'VELHA3'"); // calculada quando ainda era negociada
  db.exec("INSERT INTO evento VALUES ('PETR4', '2026-12-30', 'desdobramento', 2), ('PETR4', '2027-01-05', 'desdobramento', 5)"); // o segundo só vale no pregão seguinte
  db.exec(readFileSync("coleta/variacoes.sql", "utf8"));
  const le = (codigo: string) => { const r = db.prepare("SELECT dia, semana, mes, ano FROM ativo WHERE codigo = ?").get(codigo)!; return [r.dia, r.semana, r.mes, r.ano]; };
  assert.deepEqual(le("PETR4"), [0.1, 0.21, 0.5125, 1.42]);
  assert.deepEqual(le("ONTEM3"), [null, null, null, null], "não teve negócio no último pregão");
  assert.deepEqual(le("BKNG34"), [0.2, 0.2, null, null]);
  for (const c of ["VELHA3", "PARADA3", "NOVA3", "CDI"]) assert.deepEqual(le(c), [null, null, null, null], c);
});

test("os alertas olham cada fechamento novo uma vez e acompanham os desdobramentos", () => {
  const db = new DatabaseSync(":memory:");
  for (const f of ["0001_conta", "0003_mercado", "0005_proventos", "0008_noticias_e_alertas", "0009_alertas"]) db.exec(readFileSync(`db/migrations/${f}.sql`, "utf8"));
  db.exec("PRAGMA foreign_keys = OFF; INSERT INTO ativo (codigo, tipo, nome, valor, data) VALUES ('PETR4', 'acao', 'PETROBRAS PN', 40, '2026-12-28')");
  const cria = db.prepare("INSERT INTO alerta (id, usuario_id, codigo, acima, valor, base, email) VALUES (?, 1, 'PETR4', ?, ?, '2026-12-28', 0)"), confere = () => db.prepare(confereSql(false)).run();
  cria.run(1, 1, 44); cria.run(2, 0, 36); cria.run(3, 0, 30);
  const le = () => db.prepare("SELECT valor, data, preco FROM alerta ORDER BY id").all().map((r) => [r.valor, r.data, r.preco]);
  db.exec("UPDATE ativo SET valor = 50");
  confere();
  assert.deepEqual(le(), [[44, null, null], [36, null, null], [30, null, null]], "o mesmo dia não vale de novo");
  db.exec("INSERT INTO evento VALUES ('PETR4', '2026-12-28', 'desdobramento', 2); UPDATE ativo SET valor = 17, data = '2026-12-29'");
  confere();
  assert.deepEqual(le(), [[22, null, null], [18, "2026-12-29", 17], [15, null, null]]);
  db.exec("UPDATE ativo SET valor = 23, data = '2026-12-30'");
  confere();
  assert.deepEqual(le(), [[22, "2026-12-30", 23], [18, "2026-12-29", 17], [15, null, null]], "o desdobramento só conta uma vez");
  // A coleta falhou um dia: o fechamento do meio também vale. E uma mudança que só um grupamento explica vem marcada.
  cria.run(4, 0, 20); db.exec("UPDATE alerta SET base = '2026-12-30', referencia = 23 WHERE id = 4; INSERT INTO serie VALUES ('PETR4', 2026, '{\"12-31\": 19.5}'); UPDATE ativo SET valor = 24, data = '2027-01-04'");
  confere();
  assert.deepEqual(le()[3], [20, "2026-12-31", 19.5]);
  cria.run(5, 1, 100); db.exec("UPDATE alerta SET base = '2027-01-04', referencia = 24 WHERE id = 5; UPDATE ativo SET valor = 240, data = '2027-01-05'");
  confere();
  assert.deepEqual(db.prepare("SELECT id, salto FROM alerta WHERE data IS NOT NULL ORDER BY id").all().map((r) => [r.id, r.salto]), [[1, 0], [2, 0], [4, 0], [5, 1]]);
});

test("das notícias, só o que é de dinheiro, com a hora e o endereço certos", () => {
  const [a, b] = feed(`<rss><item><title><![CDATA[Dólar cai &#8216;um pouco&#8217; &amp; fecha a R$ 5]]></title><link>https://x.com/dolar/?utm=1</link><pubDate>Tue, 29 Dec 2026 20:23:27 +0000</pubDate><category><![CDATA[Mercados]]></category></item>
    <entry><title type="html">BC &amp;amp; CMN</title><link rel="alternate" href="https://www.bcb.gov.br//detalhenoticia/1/nota" /><updated>2026-12-28T14:57:57-03:00</updated></entry><item><title>Sem endereço</title><link>javascript:alert(1)</link></item></rss>`);
  assert.deepEqual(a, { url: "https://x.com/dolar/", titulo: "Dólar cai ‘um pouco’ & fecha a R$ 5", em: Date.parse("2026-12-29T20:23:27Z") / 1000, secoes: ["Mercados"] });
  assert.deepEqual([b.url, b.titulo, b.em], ["https://www.bcb.gov.br/detalhenoticia/1/nota", "BC & CMN", Date.parse("2026-12-28T17:57:57Z") / 1000]);
  assert.equal(feed("<item><title>x</title><link>https://x.com/a</link><pubDate>2026-12-29T17:21:57</pubDate></item>")[0].em, Date.parse("2026-12-29T20:21:57Z") / 1000);
  assert.deepEqual([["Mercados", "B3"], ["Sem Categoria", "Economia"], ["Internacional", "Economia"], ["Política"], []].map(interessa), [true, true, false, false, true]);
});

test("a agenda do IBGE só com o que mexe com investimentos", () => {
  const d = (alias_produto: string, inicio: number, fim = 0) => divulgacao({ data_divulgacao: "12/01/2027 09:00:00", alias_produto, ano_referencia_inicio: 2026, mes_referencia_inicio: inicio, mes_referencia_fim: fim });
  assert.deepEqual(d("indice-nacional-de-precos-ao-consumidor-amplo", 12), [{ data: "2027-01-12", titulo: "IPCA de dezembro" }]);
  assert.equal(d("contas-nacionais-trimestrais", 7, 9)[0]?.titulo, "PIB do 3º trimestre");
  assert.deepEqual(d("censo-da-educacao", 1), []);
});
