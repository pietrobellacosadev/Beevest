import { baixa, csv, json, linhas, zip } from "./baixa.ts";
import type { Evento, Provento, Series } from "../motor/evolucao.ts";
import type { Balanco as BalancoLido, Papel } from "../motor/indicadores.ts";
import { lista } from "../motor/radar.ts";
import { type Balanco, Colheita } from "./banco.ts";

/** O período pedido, em AAAA-MM-DD. */
export type Periodo = { desde: string; hoje: string };
type Fonte = (c: Colheita, p: Periodo, consulta: <T>(sql: string) => T[]) => Promise<void>;

const DIA = 86_400_000;
const soma = (data: string, dias: number) => new Date(Date.parse(data) + dias * DIA).toISOString().slice(0, 10);
const anos = ({ desde, hoje }: Periodo) => Array.from({ length: +hoje.slice(0, 4) - +desde.slice(0, 4) + 1 }, (_, i) => +desde.slice(0, 4) + i);
/** 28/12/2026 → 2026-12-28, e ao contrário. */
const vira = (data: string) => data.split(/[/-]/).reverse().join(data.includes("/") ? "-" : "/");
/** 1.234,56 → 1234.56 */
const numero = (t: string) => Number(t.replaceAll(".", "").replace(",", "."));

/* ---------- B3 ---------- */

/** O código BDI do arquivo da B3. O 05 são ações sob sanção da bolsa, por balanço atrasado; 06, 07 e 08, de empresas em recuperação. O 14 mistura ETFs com outros fundos. */
const TIPOS: Record<string, string> = { "02": "acao", "05": "acao", "06": "acao", "07": "acao", "08": "acao", "12": "fii", "13": "fiagro", "14": "etf", "34": "bdr", "35": "bdr", "36": "bdr" };
const NAO_E_ETF = /^(FIP|FIC|FII|FI|FIA|FIM|FIRF|FIDC|FDC|FINAM|FINOR|FISET|FUNDES|CEPAC|ISENTO|INFRA|CAPINFR|SPARTA)\b|\b(FIC|FIM|INFRAF)\b|^(AZQ|INFB|NIKOS|NU|VANG) INFRA\b/;

/** Uma linha do COTAHIST, se for de um papel do mercado à vista que o site mostra. */
export function cotacao(l: string) {
  const bdi = TIPOS[l.slice(10, 12)], codigo = l.slice(12, 24).trim(), papel = l.slice(27, 39).trim(), fechamento = +l.slice(108, 121);
  if (!l.startsWith("01") || l.slice(24, 27) !== "010" || !bdi || /^(IBOV|SMLL)11$/.test(codigo) || !fechamento) return;
  const tipo = l.slice(39, 41) === "DR" ? "bdr" : bdi !== "etf" ? bdi : /^FI ?AGRO/.test(papel) ? "fiagro" : NAO_E_ETF.test(papel) ? "fundo" : "etf"; // até 2018 os BDRs vinham junto com as ações
  return {
    data: `${l.slice(2, 6)}-${l.slice(6, 8)}-${l.slice(8, 10)}`,
    valor: fechamento / 100 / +l.slice(210, 217), // alguns papéis são cotados por lote de 100 ou de 1.000
    ativo: { codigo, tipo, nome: tipo === "acao" ? `${papel} ${l.slice(39, 42).trim()}` : papel, volume: +l.slice(170, 188) / 100 },
  };
}

const b3: Fonte = async (c, p) => {
  const base = "https://bvmf.bmfbovespa.com.br/InstDados/SerHist/COTAHIST_", arquivos: string[] = [];
  if (Date.parse(p.hoje) - Date.parse(p.desde) > 60 * DIA) for (const ano of anos(p)) arquivos.push(`A${ano}`);
  else for (let d = p.desde; d <= p.hoje; d = soma(d, 1)) if (new Date(d).getUTCDay() % 6) arquivos.push(`D${vira(d).replaceAll("/", "")}`);
  for (const nome of arquivos) {
    for (const [, texto] of (await zip(`${base}${nome}.ZIP`)) ?? []) {
      let total = 0, declarado = NaN;
      for await (const l of linhas(texto)) {
        if (l.startsWith("01")) total++;
        else if (l.startsWith("99")) declarado = +l.slice(31, 42);
        const papel = cotacao(l);
        if (papel && papel.data >= p.desde) c.ativo(papel.data, papel.ativo, papel.valor);
      }
      if (total !== declarado && total + 2 !== declarado) throw new Error(`${nome} veio incompleto: ${total} linhas de ${declarado}`); // o manual da B3 conta o começo e o fim; o arquivo diário, não
    }
  }
};

const LISTADOS = "https://sistemaswebb3-listados.b3.com.br/";
const pedido = (corpo: object) => Buffer.from(JSON.stringify({ language: "pt-br", ...corpo })).toString("base64");

/** O fechamento de cada dia do Ibovespa e do IFIX: uma linha por dia do mês, uma coluna por mês. */
const indices: Fonte = async (c, p) => {
  for (const [codigo, nome] of [["IBOV", "Ibovespa"], ["IFIX", "Índice de fundos imobiliários"]]) {
    for (const ano of anos(p)) {
      const r = await json<{ results: Record<string, string | number | null>[] }>(`${LISTADOS}indexStatisticsProxy/IndexCall/GetPortfolioDay/${pedido({ index: codigo, year: String(ano) })}`);
      for (const dia of r?.results ?? []) for (let mes = 1; mes <= 12; mes++) {
        const v = dia[`rateValue${mes}`], data = `${ano}-${String(mes).padStart(2, "0")}-${String(dia.day).padStart(2, "0")}`;
        if (typeof v === "string" && data >= p.desde) c.ativo(data, { codigo, tipo: "indice", nome }, numero(v));
      }
    }
  }
};

/** O CNPJ e o setor de cada empresa, pelas quatro letras do código. O cadastro da CVM também tem, mas com códigos errados (CSN, BTG, MBRF). */
const empresas: Fonte = async (c, p) => {
  type Pagina = { page: { totalPages: number }; results: { issuingCompany: string; cnpj: string; segment: string }[] };
  const pagina = async (n: number) => {
    const r = await json<Pagina>(`${LISTADOS}listedCompaniesProxy/CompanyCall/GetInitialCompanies/${pedido({ pageNumber: n, pageSize: 120 })}`);
    if (!r?.results.length) throw new Error(`a página ${n} da lista de empresas veio vazia`);
    for (const e of r.results) if (/^[A-Z0-9]{4}$/.test(e.issuingCompany) && +e.cnpj) c.empresa(e.issuingCompany, e.issuingCompany === "TUPY" ? "84683374000149" : e.cnpj, e.segment); // da Tupy, a B3 informa uma filial, e a CVM, a matriz
    return r.page.totalPages;
  };
  const total = await pagina(1);
  await Promise.all(Array.from({ length: total - 1 }, (_, i) => pagina(i + 2)));
  c.ate = p.hoje;
};

const TIPO_DE_PROVENTO: Record<string, string> = { DIVIDENDO: "dividendo", "JRS CAP PROPRIO": "jcp", RENDIMENTO: "rendimento", "AMORTIZACAO RF": "amortizacao", "REST CAP DIN": "amortizacao" };
/** Desdobramentos que a lista da B3 não traz, com o fator que a empresa anunciou ou, em SEQL3, VIVR3, LUXM4, SHUL4 e HGAG11, o do salto do preço. */
const FALTAM: [codigo: string, com: string, tipo: string, fator: number][] = [
  ["KEPL3", "2022-05-05", "desdobramento", 3], ["CASH3", "2021-09-09", "desdobramento", 6], ["IFCM3", "2025-07-30", "grupamento", 0.05], ["IFCM3", "2025-11-06", "grupamento", 0.05],
  ["SEQL3", "2024-05-29", "grupamento", 0.05], ["SEQL3", "2025-12-01", "grupamento", 0.1], ["VIVR3", "2023-06-09", "grupamento", 0.1], ["LUXM4", "2023-04-27", "desdobramento", 4], ["SHUL4", "2021-04-15", "desdobramento", 2],
  ["JFEN3", "2024-11-21", "grupamento", 0.05], ["RCSL3", "2024-05-29", "grupamento", 0.25], ["RCSL4", "2024-05-29", "grupamento", 0.25], ["HGAG11", "2023-01-04", "desdobramento", 4],
];
/** E um que ela lista, mas que o preço negociado mostra que não houve. */
const NAO_HOUVE = "BTAG11 2025-02-07";
/** O número no fim do código da bolsa, pelo que o ISIN diz do papel: BRPETRACNPR6 é PETR4. Os recibos e direitos de subscrição ficam de fora. */
export const codigoDoIsin = (isin: string) => {
  const fim = { ACNOR: "3", ACNPR: "4", ACNPA: "5", ACNPB: "6", ACNPC: "7", ACNPD: "8" }[isin.slice(6, 11)] ?? (/^(CDA|UNT|CTF)/.test(isin.slice(6)) ? "11" : "");
  return fim && isin.slice(2, 6) + fim;
};
/** A B3 dá o desdobramento e a bonificação em % a mais, e o grupamento em quanto cada papel passa a valer. */
export const fatorDe = (tipo: string, n: number) => (tipo === "GRUPAMENTO" ? n : 1 + n / 100);

type Suplemento = { cashDividends?: { isinCode: string; rate: string; label: string; lastDatePrior: string; paymentDate: string }[]; stockDividends?: { isinCode: string; assetIssued: string; factor: string; label: string; lastDatePrior: string }[]; tradingName?: string };
type Antigos = { page: { totalPages: number }; results: { typeStock: string; valueCash: string; corporateAction: string; lastDatePriorEx: string; quotedPerShares: string }[] };

/** Proventos, desdobramentos, grupamentos e bonificações das ações e dos FIIs negociados neste mês. A B3 mostra um ano deles; com `--desde`, os mais antigos das empresas vêm de outra lista, sem a data do pagamento. */
const proventos: Fonte = async (c, p, consulta) => {
  const papeis = consulta<{ codigo: string; tipo: string }>(`SELECT codigo, tipo FROM ativo WHERE tipo IN ('acao', 'fii', 'fiagro') AND data >= '${soma(p.hoje, -30)}'`);
  if (!papeis.length) throw new Error("o banco ainda não tem ações: rode a fonte b3 antes");
  const existe = new Set(papeis.map((a) => a.codigo)), raizes = [...Map.groupBy(papeis, (a) => a.codigo.slice(0, 4))].map(([raiz, a]) => [raiz, a[0].tipo === "acao"] as const);
  const data = (d: string) => (/^\d\d\/\d\d\/(19|20)\d\d$/.test(d ?? "") ? vira(d) : undefined);
  const busca = async ([raiz, empresa]: (typeof raizes)[number]) => {
    const caminho = empresa ? `listedCompaniesProxy/CompanyCall/GetListedSupplementCompany/${pedido({ issuingCompany: raiz })}` : `fundsProxy/fundsCall/GetListedSupplementFunds/${pedido({ cnpj: "0", identifierFund: raiz, typeFund: 7 })}`;
    // Quem não tem nada volta vazio, sem ser JSON; e o JSON às vezes vem dentro de um texto.
    let r = await baixa(LISTADOS + caminho, async (x) => { const t = await x.text(); return t ? JSON.parse(t) : undefined; });
    if (typeof r === "string") r = r ? JSON.parse(r) : undefined;
    const s: Suplemento | undefined = Array.isArray(r) ? r[0] : r;
    let primeiro = p.hoje;
    for (const d of s?.cashDividends ?? []) {
      const codigo = codigoDoIsin(d.isinCode), com = data(d.lastDatePrior), tipo = TIPO_DE_PROVENTO[d.label.trim()], valor = numero(d.rate);
      if (com && com < primeiro) primeiro = com;
      if (existe.has(codigo) && com && tipo && valor > 0) c.provento({ codigo, com, tipo, valor, pagamento: data(d.paymentDate) });
    }
    for (const e of s?.stockDividends ?? []) {
      const codigo = codigoDoIsin(e.isinCode), com = data(e.lastDatePrior), tipo = e.label.trim(), fator = fatorDe(tipo, numero(e.factor));
      if (!existe.has(codigo) || !com || com < "2000-01-01" || `${codigo} ${com}` === NAO_HOUVE) continue;
      // Quem recebe papéis de outra classe ou de outra empresa fica com a mesma quantidade destes, mas o preço cai: a tela avisa.
      if (/^(BONIFICACAO|CIS RED CAP|REST CAP ACOES)$/.test(tipo) && e.assetIssued !== e.isinCode) c.evento(codigo, com, "distribuicao", 1);
      else if (/^(DESDOBRAMENTO|GRUPAMENTO|BONIFICACAO)$/.test(tipo) && e.assetIssued === e.isinCode && fator > 0 && fator !== 1) c.evento(codigo, com, tipo.toLowerCase(), fator);
    }
    if (!empresa || !s?.tradingName || p.desde > soma(p.hoje, -365)) return;
    for (let n = 1, total = 1; n <= total; n++) {
      const pagina = await json<Antigos>(`${LISTADOS}listedCompaniesProxy/CompanyCall/GetListedCashDividends/${pedido({ pageNumber: n, pageSize: 120, tradingName: s.tradingName.trim().replace(/[/.]/g, "") })}`);
      total = pagina?.page.totalPages ?? 0;
      // A lista vem por classe de ação, e só dentro de cada uma por data: não dá para parar no primeiro antigo demais.
      for (const d of pagina?.results ?? []) {
        const codigo = raiz + ({ ON: "3", PN: "4", PNA: "5", PNB: "6", UNT: "11" }[d.typeStock.trim()] ?? ""), com = data(d.lastDatePriorEx), tipo = TIPO_DE_PROVENTO[d.corporateAction.trim()], valor = numero(d.valueCash) / (numero(d.quotedPerShares) || 1);
        if (existe.has(codigo) && com && com >= p.desde && com < primeiro && tipo && valor > 0) c.provento({ codigo, com, tipo, valor });
      }
    }
  };
  for (const [codigo, com, tipo, fator] of FALTAM) if (existe.has(codigo)) c.evento(codigo, com, tipo, fator);
  // Quatro de cada vez, para não pesar no site da B3.
  const fila = raizes.values();
  await Promise.all(Array.from({ length: 4 }, async () => { for (const r of fila) await busca(r); }));
  c.ate = p.hoje;
};

/* ---------- Banco Central ---------- */

const SGS = [
  [432, "SELIC", "juros", "Meta da Selic, % ao ano"],
  [12, "CDI", "juros", "CDI, % ao dia"],
  [195, "POUPANCA", "juros", "Poupança, % no mês que começa no dia"],
  [433, "IPCA", "inflacao", "IPCA, % no mês"],
  [189, "IGPM", "inflacao", "IGP-M, % no mês"],
  [1, "USD", "moeda", "Dólar PTAX"],
  [21619, "EUR", "moeda", "Euro PTAX"],
] as const;

const bancoCentral: Fonte = async (c, p) => {
  for (const [serie, codigo, tipo, nome] of SGS) {
    // Dez anos é o máximo por pedido. No mínimo 70 dias, para alcançar o último mês dos índices de inflação.
    for (let de = [p.desde, soma(p.hoje, -70)].sort()[0]; de <= p.hoje; de = soma(de, 3650)) {
      const ate = [p.hoje, soma(de, 3649)].sort()[0];
      const r = await json<{ data: string; valor: string }[]>(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serie}/dados?formato=json&dataInicial=${vira(de)}&dataFinal=${vira(ate)}`);
      for (const v of r ?? []) if (vira(v.data) <= p.hoje) c.ativo(vira(v.data), { codigo, tipo, nome }, +v.valor); // a meta da Selic vem com dias que ainda não chegaram
    }
  }
  // O que o mercado espera: a mediana do boletim Focus para cada ano.
  const focus = new URL("https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais");
  const filtro = `(Indicador eq 'IPCA' or Indicador eq 'Selic' or Indicador eq 'Câmbio' or Indicador eq 'PIB Total') and baseCalculo eq 0 and Data ge '${soma(p.hoje, -14)}'`;
  const r = await json<{ value: { Indicador: string; Data: string; DataReferencia: string; Mediana: number }[] }>(`${focus}?$format=json&$filter=${encodeURIComponent(filtro)}`);
  if (!r?.value.length) throw new Error("o Focus veio vazio");
  for (const v of r.value) c.ativo(v.Data, { codigo: `Focus ${v.Indicador} ${v.DataReferencia}`, tipo: "expectativa", nome: `${v.Indicador} esperado para ${v.DataReferencia}` }, v.Mediana);
};

/* ---------- Tesouro ---------- */

/** O nome da vitrine do Tesouro. O Renda+ e o Educa+ levam o ano do primeiro pagamento, e não o do último, que é o do arquivo. */
export const nomeDoTitulo = (tipo: string, vencimento: string) => `${tipo.replace(" Aposentadoria Extra", "")} ${+vencimento.slice(0, 4) - (tipo.includes("Renda+") ? 19 : tipo.includes("Educa+") ? 4 : 0)}`;

const tesouro: Fonte = async (c, p) => {
  const url = "https://www.tesourotransparente.gov.br/ckan/dataset/df56aa42-484a-4a59-8184-7676580c81e3/resource/796d2059-14e9-44e3-80c9-2d9e30b405c1/download/precotaxatesourodireto.csv";
  const texto = await baixa(url, async (r) => new TextDecoder("latin1").decode(await r.arrayBuffer()));
  for await (const t of csv((texto ?? "").trimEnd().split(/\r?\n/))) {
    const data = vira(t["Data Base"]), tipo = t["Tipo Titulo"], valor = numero(t["PU Venda Manha"]);
    if (data < p.desde || !valor) continue;
    const vencimento = vira(t["Data Vencimento"]);
    // O valor é o de quem vende antes do vencimento, que é quanto o título vale na carteira.
    c.ativo(data, { codigo: `${tipo} ${t["Data Vencimento"]}`, tipo: "tesouro", nome: nomeDoTitulo(tipo, vencimento), vencimento, taxa: numero(t["Taxa Compra Manha"]) }, valor);
  }
};

/* ---------- Binance ---------- */

// shortcut: os pares em real da Binance em 29/12/2026, à mão, porque a lista dela pesa 18 MB; rever quando faltar uma moeda.
const MOEDAS = { BTC: "Bitcoin", ETH: "Ethereum", USDT: "Tether", USDC: "USD Coin", BNB: "BNB", XRP: "XRP", SOL: "Solana", ADA: "Cardano", DOGE: "Dogecoin", LTC: "Litecoin", LINK: "Chainlink", AVAX: "Avalanche", SHIB: "Shiba Inu", PEPE: "Pepe", NEAR: "NEAR", RENDER: "Render", POL: "Polygon", SUI: "Sui" };

const binance: Fonte = async (c, p) => {
  for (const [codigo, nome] of Object.entries(MOEDAS)) {
    for (let de = Date.parse(p.desde); de < Date.now(); ) {
      const velas = (await json<[number, string, string, string, string, string, number, string][]>(`https://data-api.binance.vision/api/v3/klines?symbol=${codigo}BRL&interval=1d&limit=1000&startTime=${de}`)) ?? [];
      // Só dias encerrados, à meia-noite de Londres. O preço de agora é outra consulta.
      for (const v of velas) if (v[6] < Date.now()) c.ativo(new Date(v[0]).toISOString().slice(0, 10), { codigo, tipo: "cripto", nome, volume: +v[7] }, +v[4]);
      if (velas.length < 1000) break;
      de = velas.at(-1)![0] + DIA;
    }
  }
};

/* ---------- CVM ---------- */

const CVM = "https://dados.cvm.gov.br/dados/";
const arquivo = (z: Map<string, Buffer> | undefined, trecho: string, opcional = false) => {
  if (!z) return []; // o ano ainda não tem arquivo
  const achado = [...z].find(([nome]) => nome.includes(trecho));
  if (!achado && opcional) return [];
  if (!achado) throw new Error(`o ZIP da CVM veio sem ${trecho}`);
  return csv(linhas(achado[1]));
};
/** Sempre o ano anterior junto: em janeiro ainda chegam os números de dezembro. */
const anosDaCvm = (p: Periodo) => anos({ ...p, desde: [p.desde, `${+p.hoje.slice(0, 4) - 1}`].sort()[0] });

/** Fundos que informam à CVM o ISIN de outro, ou o de antes de trocarem de código na bolsa. */
const RAIZ_CERTA: Record<string, string> = {
  "08.696.175/0001-97": "FIIP", "01.657.856/0001-05": "SCPF", "41.081.356/0001-84": "BIME",
  "28.729.197/0001-13": "PCIP", "26.499.833/0001-32": "PMLL", "35.507.457/0001-71": "PSEC", "14.410.722/0001-29": "TVRI", "30.871.698/0001-81": "VVMR",
};

const fiis: Fonte = async (c, p) => {
  /** Alguns fundos informam o ISIN de outro. O negociado na bolsa é o que tem mais cotistas. */
  const donos = new Map<string, { cnpj: string; setor: string; cotistas: number }>(), meses: Record<string, string>[] = [], isin = new Map<string, { raiz: string; setor: string }>();
  for (const ano of anosDaCvm(p)) {
    const z = await zip(`${CVM}FII/DOC/INF_MENSAL/DADOS/inf_mensal_fii_${ano}.zip`);
    for await (const g of arquivo(z, "_geral_")) {
      const cnpj = g.CNPJ_Fundo_Classe ?? g.CNPJ_Fundo;
      if (/^BR[A-Z0-9]{4}CTF/.test(g.Codigo_ISIN)) isin.set(cnpj, { raiz: RAIZ_CERTA[cnpj] ?? g.Codigo_ISIN.slice(2, 6), setor: g.Segmento_Atuacao });
    }
    for await (const m of arquivo(z, "_complemento_")) meses.push(m);
  }
  for (const m of meses) {
    const cnpj = m.CNPJ_Fundo_Classe ?? m.CNPJ_Fundo, f = isin.get(cnpj), cotistas = +m.Total_Numero_Cotistas;
    if (f && cotistas > (donos.get(f.raiz)?.cotistas ?? 0)) donos.set(f.raiz, { cnpj, setor: f.setor, cotistas });
  }
  for (const [raiz, d] of donos) c.empresa(raiz, d.cnpj, d.setor);
  for (const m of meses) {
    const cnpj = m.CNPJ_Fundo_Classe ?? m.CNPJ_Fundo, raiz = isin.get(cnpj)?.raiz, rendimento = Number(m.Percentual_Dividend_Yield_Mes || NaN), cota = +m.Valor_Patrimonial_Cotas;
    if (!raiz || donos.get(raiz)?.cnpj !== cnpj) continue;
    if (cota > 0) c.anota(`${raiz}11 patrimonio`, m.Data_Referencia, cota);
    if (rendimento >= 0 && rendimento <= 0.2) c.anota(`${raiz}11 rendimento`, m.Data_Referencia, rendimento); // fora disso é erro de quem preencheu: há fundo com -2.074% no mês
  }
  // Desde maio de 2025, os Fiagros informam em outro arquivo, um por mês.
  for (let mes = [soma(p.desde, -90), "2025-05-01"].sort()[1].slice(0, 7); mes <= p.hoje.slice(0, 7); mes = soma(`${mes}-28`, 5).slice(0, 7)) {
    const maior = new Map<string, number>(); // dois fundos com o mesmo ISIN: vale o de mais cotistas
    for await (const m of arquivo(await zip(`${CVM}FIAGRO/DOC/INF_MENSAL/DADOS/inf_mensal_fiagro_${mes.replace("-", "")}.zip`), "_fiagro_2")) {
      const raiz = m.Codigo_ISIN.slice(2, 6), cota = +m.Valor_Patrimonial_Cotas, cotistas = +m.Numero_Cotistas;
      if (!/^BR[A-Z0-9]{4}(CTF|R01M)/.test(m.Codigo_ISIN) || !(cota > 0) || cotistas < (maior.get(raiz) ?? 0)) continue;
      if (Math.abs(Math.log10((cota * +m.Cotas_Emitidas) / +m.Patrimonio_Liquido)) > 1) continue; // há quem escreva o patrimônio inteiro no lugar do valor de cada cota
      maior.set(raiz, cotistas);
      c.anota(`${raiz}11 patrimonio`, m.Data_Referencia, cota);
    }
  }
};

type Conta = Record<"CNPJ_CIA" | "DT_REFER" | "VERSAO" | "ESCALA_MOEDA" | "ORDEM_EXERC" | "DT_INI_EXERC" | "CD_CONTA" | "DS_CONTA" | "VL_CONTA", string>;
type Rascunho = Partial<Balanco> & { versao: number; lucroTotal?: number; lucroMinoritarios?: number; porAcao?: number; minoritarios?: number };

/** Junta as contas de cada empresa e período. O número da conta muda de setor para setor; a descrição é que diz qual é. */
export function lancaConta(r: Map<string, Rascunho>, l: Conta) {
  if (l.ORDEM_EXERC !== "ÚLTIMO") return; // o outro é o ano anterior, para comparar
  const chave = `${l.CNPJ_CIA} ${l.DT_REFER}`, versao = +l.VERSAO, inicio = l.DT_INI_EXERC, conta = l.CD_CONTA, valor = +l.VL_CONTA * (l.ESCALA_MOEDA === "MIL" ? 1000 : 1);
  let b = r.get(chave);
  if (!b || versao > b.versao) r.set(chave, (b = { versao }));
  if (versao < b.versao) return;
  if (inicio) {
    // O trimestral traz o trimestre e o acumulado do ano: vale o acumulado, que é o que começa antes.
    if (b.inicio && inicio > b.inicio) return;
    if (inicio !== b.inicio) Object.assign(b, { inicio, receita: undefined, lucro: undefined, lucroTotal: undefined, lucroMinoritarios: undefined, porAcao: undefined });
    if (conta === "3.01") b.receita = valor;
    else if (/^3\.\d\d$/.test(conta) && /^lucro.*per[ií]odo$/i.test(l.DS_CONTA)) b.lucroTotal = valor;
    else if (/^3\.\d\d\.01$/.test(conta) && /empresa controladora$/i.test(l.DS_CONTA)) b.lucro = valor;
    else if (/^3\.\d\d\.02$/.test(conta) && /não controladores$/i.test(l.DS_CONTA)) b.lucroMinoritarios = valor;
    else if (conta.startsWith("3.99.")) b.porAcao ||= +l.VL_CONTA; // já vem em reais por ação, e muitas vezes zerado
  } else if (/^2\.\d\d$/.test(conta) && /^patrim[ôo]nio l[íi]quido/i.test(l.DS_CONTA)) b.patrimonio = valor;
  else if (/^2\.\d\d\.\d\d$/.test(conta) && /^(participação dos acionistas|patrim[ôo]nio l[íi]quido atribuído aos) não controladores$/i.test(l.DS_CONTA)) b.minoritarios = valor;
}

/** O lucro dos sócios da controladora. Se a empresa errou ao digitar, ele não fecha com o total; aí vale o do balanço individual, que é o mesmo lucro, desde que feche. */
export function lucroDe(b: Rascunho, individual: Rascunho) {
  const total = b.lucroTotal ?? 0, fecha = (x = 0) => Math.abs(x + (b.lucroMinoritarios ?? 0) - total) <= Math.abs(total) * 0.005;
  return b.lucro && !fecha(b.lucro) && fecha(individual.lucroTotal) ? individual.lucroTotal : b.lucro || b.lucroTotal; // quem não separa os sócios deixa zero
}

/** A CVM não diz se a empresa informou as ações em unidades ou em milhares. Dizem o lucro e o patrimônio por ação. Se um desmente o outro, ou os dois faltam, fica vazio: errar aqui seria errar por mil vezes. */
export function acoesDe(informadas: number, lucro = 0, porAcao = 0, patrimonio = 0) {
  if (!(informadas > 0)) return;
  const peloLucro = lucro / (porAcao || NaN), a = [1, 1000].find((x) => (informadas * x) / peloLucro > 0.4 && (informadas * x) / peloLucro < 2.5);
  const porAcaoInformada = Math.abs(patrimonio) / informadas; // com as ações em milhares, sai mil vezes maior
  const b = porAcaoInformada > 0 && porAcaoInformada < 100 ? 1 : porAcaoInformada > 1000 ? 1000 : undefined;
  const vezes = (peloLucro > 0 && !a) || (a && b && a !== b) ? undefined : (a ?? b);
  return vezes && informadas * vezes;
}

const balancos: Fonte = async (c, p) => {
  for (const doc of ["ITR", "DFP"]) for (const ano of anosDaCvm(p)) {
    const nome = `${doc.toLowerCase()}_cia_aberta`, z = await zip(`${CVM}CIA_ABERTA/DOC/${doc}/DADOS/${nome}_${ano}.zip`);
    const [grupo, sozinha] = [new Map<string, Rascunho>(), new Map<string, Rascunho>()];
    for (const [r, qual] of [[grupo, "con"], [sozinha, "ind"]] as const) for (const quadro of ["DRE", "BPP"]) for await (const l of arquivo(z, `_${quadro}_${qual}_`)) lancaConta(r, l as Conta);
    const capital = new Map<string, number>(); // os arquivos mais antigos não têm
    for await (const l of arquivo(z, "_composicao_capital_", true)) capital.set(`${l.CNPJ_CIA} ${l.DT_REFER}`, +l.QT_ACAO_TOTAL_CAP_INTEGR - +l.QT_ACAO_TOTAL_TESOURO);
    for (const [chave, individual] of sozinha) {
      const g = grupo.get(chave), b = g?.inicio && g.patrimonio ? g : individual; // a TIM entrega o consolidado em branco
      const [cnpj, fim] = chave.split(" "), lucro = lucroDe(b, individual);
      if (!b.inicio) continue;
      const patrimonio = b.patrimonio === undefined ? undefined : b.patrimonio - (b.minoritarios ?? 0);
      c.balanco({ cnpj, fim, inicio: b.inicio, receita: b.receita, lucro, patrimonio, acoes: acoesDe(capital.get(chave) ?? 0, lucro, b.porAcao, patrimonio) });
    }
  }
};

/* ---------- IBGE ---------- */

/** As divulgações que mexem com os investimentos, entre as dezenas que o IBGE faz. */
const DIVULGACOES: Record<string, string> = {
  "indice-nacional-de-precos-ao-consumidor-amplo": "IPCA", "indice-nacional-de-precos-ao-consumidor-amplo-15": "IPCA-15", "indice-nacional-de-precos-ao-consumidor": "INPC",
  "contas-nacionais-trimestrais": "PIB", "pesquisa-nacional-por-amostra-de-domicilios-continua-mensal": "Desemprego",
  "pesquisa-industrial-mensal-producao-fisica-brasil": "Produção da indústria", "pesquisa-mensal-de-comercio": "Vendas do comércio", "pesquisa-mensal-de-servicos": "Volume de serviços",
};
const MESES = ["", "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
type Divulgacao = { data_divulgacao: string; alias_produto: string; ano_referencia_inicio: number; mes_referencia_inicio: number; mes_referencia_fim: number };
export function divulgacao(i: Divulgacao) {
  const nome = DIVULGACOES[i.alias_produto], mes = i.mes_referencia_fim || i.mes_referencia_inicio;
  if (!nome) return [];
  return [{ data: vira(i.data_divulgacao.slice(0, 10)), titulo: nome === "PIB" ? `PIB do ${Math.ceil(mes / 3)}º trimestre` : mes ? `${nome} de ${MESES[mes]}` : nome }];
}
const agenda: Fonte = async (c, p) => {
  const dia = (d: string) => `${d.slice(5)}-${d.slice(0, 4)}`, desde = [p.desde, soma(p.hoje, -365)].sort()[1]; // esta API quer mês-dia-ano, e a tela só mostra o último ano
  const r = await json<{ items: Divulgacao[]; totalPages: number }>(`https://servicodados.ibge.gov.br/api/v3/calendario/?${new URLSearchParams({ de: dia(desde), ate: dia(soma(p.hoje, 400)), qtd: "1000" })}`);
  if (!r?.items.length || r.totalPages > 1) throw new Error("o calendário do IBGE veio vazio ou em partes");
  const itens = r.items.flatMap(divulgacao);
  if (!itens.length) throw new Error("o IBGE mudou os nomes das divulgações");
  c.agenda(desde, itens);
};

/* ---------- Notícias ---------- */

const SINAIS: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decodifica = (t: string) => t.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (tudo, hexa, decimal, nome) => (nome ? SINAIS[nome] ?? tudo : String.fromCodePoint(hexa ? parseInt(hexa, 16) : +decimal)));
/** O título, o endereço, a hora e as seções de cada notícia de um RSS ou Atom. */
export function feed(xml: string) {
  return [...xml.matchAll(/<(item|entry)\b.*?<\/\1>/gs)].flatMap(([item]) => {
    const campo = (nome: string) => decodifica(decodifica((new RegExp(`<${nome}\\b[^>]*>(.*?)</${nome}>`, "s").exec(item)?.[1] ?? "").replace(/<!\[CDATA\[(.*?)\]\]>/gs, "$1"))).replace(/\s+/g, " ").trim(); // no Atom, o título é HTML dentro de XML: tem os sinais trocados duas vezes
    const url = (campo("link") || decodifica(/<link\b[^>]*href="([^"]+)"/.exec(item)?.[1] ?? "")).split(/[?#]/)[0].replace(/(?<!:)\/\/+/g, "/"), hora = campo("pubDate") || campo("updated");
    const em = Date.parse(/^\d{4}-\d\d-\d\dT[\d:.]+$/.test(hora) ? `${hora}-03:00` : hora) / 1000; // a Exame não diz o fuso, e o horário é o de Brasília
    const titulo = campo("title"), secoes = [...item.matchAll(/<category\b[^>]*>(.*?)<\/category>/gs)].map((m) => decodifica(m[1].replace(/<!\[CDATA\[(.*?)\]\]>/gs, "$1")).trim());
    return url.startsWith("https://") && titulo && em ? [{ url, titulo, em, secoes }] : [];
  });
}
/** Os jornais misturam política, esportes e crimes: fica só o que é de dinheiro. */
const DE_DINHEIRO = /^(mercados?|economia|empresas|neg[óo]cios|business|invest|onde investir|a[çc][õo]es|fundos? imobili[áa]rios?|dividendos|renda fixa|criptomoedas|future of money|minhas finan[çc]as|exame insight)/i, FORA = /^(pol[íi]tica|internacional|mundo|brasil|esportes?|consumo)/i;
export const interessa = (secoes: string[]) => !secoes.length || (!FORA.test(secoes[0]) && secoes.some((s) => DE_DINHEIRO.test(s)));
const JORNAIS = [
  ["InfoMoney", "https://www.infomoney.com.br/feed/", 3], ["Money Times", "https://www.moneytimes.com.br/feed/", 3], ["Exame", "https://exame.com/feed/", 1],
  ["Banco Central", "https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/notasImprensa", 1],
] as const;
const noticias: Fonte = async (c, p, consulta) => {
  const falhas: [jornal: string, erro: string][] = [], amanha = Date.parse(p.hoje) / 1000 + 2 * 86_400;
  for (const [nome, url, paginas] of JORNAIS) {
    try {
      let lidas = 0, comSecao = 0, usadas = 0;
      for (let n = 1; n <= paginas; n++) for (const i of feed((await baixa(n > 1 ? `${url}?paged=${n}` : url, (r) => r.text())) ?? "")) { lidas++; if (i.secoes.length) comSecao++; if (interessa(i.secoes) && i.em < amanha) { usadas++; c.noticia(i, nome); } }
      if (!lidas) throw new Error("veio sem nenhuma notícia");
      if (comSecao >= 20 && !usadas) throw new Error("nenhuma seção conhecida: o jornal deve ter mudado os nomes");
    } catch (e) { falhas.push([nome, `${nome}: ${e instanceof Error ? e.message : e}`]); }
  }
  if (falhas.length === JORNAIS.length) throw new Error(falhas.map(([, erro]) => erro).join("; "));
  // Um jornal fora do ar não impede os outros. Parado há mais de dois dias, já é defeito: a coleta grava o que veio e termina em erro, para o GitHub avisar.
  for (const [jornal, erro] of falhas) {
    console.warn(`  notícias sem ${erro}`);
    if (((consulta<{ em: number | null }>(`SELECT max(em) AS em FROM noticia WHERE fonte = '${jornal}'`)[0]?.em) ?? 0) < amanha - 4 * 86_400) process.exitCode = 1;
  }
};

/* ---------- Radar ---------- */

/** Não busca nada fora: refaz os indicadores do mercado inteiro com o que as outras fontes gravaram. Por isso é a última. */
const radar: Fonte = async (c, _, consulta) => {
  const papeis = consulta<Papel>("SELECT codigo, iif(tipo = 'acao', tipo, 'fii') AS tipo, valor, data FROM ativo WHERE tipo IN ('acao', 'fii', 'fiagro') AND data >= (SELECT date(max(data), '-10 day') FROM ativo WHERE tipo = 'acao')");
  const ate = papeis.reduce((d, p) => (p.data > d ? p.data : d), ""), ano = Number(ate.slice(0, 4));
  if (!papeis.length) throw new Error("ainda não há preços no banco");
  const balancos = Map.groupBy(consulta<BalancoLido & { raiz: string }>(`SELECT raiz, fim, inicio, receita, lucro, patrimonio, acoes FROM empresa JOIN balanco USING (cnpj) WHERE fim >= '${ano - 3}-01-01' ORDER BY fim DESC`), (b) => b.raiz);
  const series: Series = {};
  for (const s of consulta<{ codigo: string; ano: number; dias: string }>(`SELECT codigo, ano, dias FROM serie WHERE codigo LIKE '% patrimonio' AND ano >= ${ano - 1}`)) (series[s.codigo] ??= {})[s.ano] = JSON.parse(s.dias);
  const historico = { series, proventos: consulta<Provento>(`SELECT codigo, com, tipo, valor, pagamento FROM provento WHERE com >= '${soma(ate, -400)}'`), eventos: consulta<Evento>(`SELECT codigo, data, tipo, fator FROM evento WHERE data >= '${ano - 3}-01-01'`) };
  for (const tipo of ["acao", "fii"]) c.radar(tipo, lista(papeis.filter((p) => p.tipo === tipo), (codigo) => (tipo === "acao" ? balancos.get(codigo.slice(0, 4)) ?? [] : []), historico), ate);
};

export const FONTES: Record<string, Fonte> = { b3, indices, bancoCentral, tesouro, binance, empresas, fiis, balancos, proventos, agenda, noticias, radar };
