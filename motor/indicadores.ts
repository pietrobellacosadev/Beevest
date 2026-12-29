import { type Evento, type Historico, pontosDe, soma, somaMeses } from "./evolucao.ts";

/** Do início do exercício até `fim`, em reais, como a empresa informou à CVM. */
export type Balanco = { fim: string; inicio: string; receita: number | null; lucro: number | null; patrimonio: number | null; acoes: number | null };
export type Papel = { codigo: string; tipo: string; valor: number; data: string };

/** Quantas ações há em cada unit. shortcut: a B3 não publica isto num formato aberto; unit fora da lista fica sem os indicadores por ação. */
const UNITS: Record<string, number> = { ALUP11: 3, BPAC11: 3, BRBI11: 3, ENGI11: 5, KLBN11: 5, SANB11: 2, SAPR11: 5, TAEE11: 3 };

/** Em quantos papéis de hoje se transformou cada um do dia `de`. */
const virou = (eventos: Evento[], codigo: string, de: string, ate = "9") => eventos.reduce((f, e) => (e.codigo === codigo && e.data >= de && e.data < ate ? f * e.fator : f), 1);

/** Os preços na quantidade de papéis de hoje: sem isto, um desdobramento pareceria uma queda. */
export function ajustados(codigo: string, { series, eventos }: Pick<Historico, "series" | "eventos">): [string, number][] {
  const deles = eventos.filter((e) => e.codigo === codigo), todos = pontosDe(series[codigo]);
  // Um código parado por mais de um ano volta como outro papel: NATU3 foi de uma empresa até 2019 e é de outra desde 2025.
  const volta = Math.max(0, todos.findLastIndex(([d], i) => i > 0 && Date.parse(d) - Date.parse(todos[i - 1][0]) > 365 * 864e5));
  return todos.slice(volta).map(([dia, v]) => [dia, deles.length ? v / virou(deles, codigo, dia) : v]);
}

/** O dia de um salto que só um desdobramento explica, nos papéis cujos eventos a B3 não lista. */
export const saltoSemAviso = (tipo: string, pontos: [string, number][]) => (/^(bdr|etf|fundo)$/.test(tipo) ? pontos.findLast(([, v], i) => i > 0 && (v / pontos[i - 1][1] < 0.55 || v / pontos[i - 1][1] > 1.8))?.[0] : undefined);

/** Quanto rendeu desde `desde`, com os proventos comprando mais do próprio papel: [dia, total], a partir de 1. */
export function retorno(codigo: string, historico: Historico, desde: string): [string, number][] {
  const pontos = ajustados(codigo, historico), i = Math.max(0, pontos.findLastIndex(([d]) => d <= desde)), dele = historico.proventos.filter((p) => p.codigo === codigo);
  let total = 1;
  return pontos.slice(i).map(([dia, v], j, lista) => {
    if (j) {
      const [antes, base] = lista[j - 1];
      total *= (v + dele.reduce((s, p) => (p.com >= antes && p.com < dia ? s + p.valor / virou(historico.eventos, codigo, p.com) : s), 0)) / base;
    }
    return [dia, total];
  });
}

const mesDe = (dia: string, meses: number) => somaMeses(`${dia.slice(0, 7)}-01`, meses).slice(0, 7);
const anoInteiro = (b: Balanco) => mesDe(b.inicio, 11) === b.fim.slice(0, 7);
/** O resultado dos 12 meses até o balanço `i`: no meio do exercício, o que já saiu dele, mais o exercício anterior, menos o mesmo trecho dele. `balancos` vem do mais novo ao mais antigo. */
export function dozeMeses(balancos: Balanco[], i = 0) {
  const b = balancos[i];
  if (!b) return;
  if (anoInteiro(b)) return { receita: b.receita, lucro: b.lucro };
  const cheio = balancos.find((x) => x.fim === soma(b.inicio, -1)), trecho = balancos.find((x) => x.fim.slice(0, 7) === mesDe(b.fim, -12) && x.inicio === cheio?.inicio);
  if (!cheio || !trecho || !anoInteiro(cheio)) return;
  const conta = (q: "receita" | "lucro") => (b[q] === null || cheio[q] === null || trecho[q] === null ? null : b[q] + cheio[q] - trecho[q]);
  return { receita: conta("receita"), lucro: conta("lucro") };
}

/** Os exercícios fechados, do mais antigo ao mais novo, e por fim os últimos 12 meses, se já houver balanço depois deles. */
export function porAno(balancos: Balanco[]) {
  const anos = balancos.filter(anoInteiro).reverse().map((b) => ({ nome: b.fim.slice(0, 4), receita: b.receita, lucro: b.lucro })), agora = balancos[0] && !anoInteiro(balancos[0]) && dozeMeses(balancos);
  return agora ? [...anos, { nome: "12 meses", ...agora }] : anos;
}

const dividido = (a: number | null | undefined, b: number | null | undefined) => (a == null || !b ? null : a / b);

/** Os números que se usam para olhar um papel. O que não dá para calcular fica `null`. As contas usam o preço de `papel` e os 12 meses até o último balanço. */
/** O que BDRs, ETFs, outros fundos e títulos com juros semestrais pagam não está nos dados: deles só se sabe o preço. */
export const pagaPorFora = (a: { tipo: string; nome: string }) => /^(bdr|etf|fundo)$/.test(a.tipo) || /Juros Semestrais/.test(a.nome);

export function indicadores(papel: Papel, balancos: Balanco[], historico: Historico) {
  const { codigo, tipo, valor, data } = papel, eventos = historico.eventos, fundo = tipo === "fii" || tipo === "fiagro";
  const ano = somaMeses(data, -12), pago = historico.proventos.filter((p) => p.codigo === codigo && p.tipo !== "amortizacao" && p.com > ano && p.com <= data).reduce((s, p) => s + p.valor / virou(eventos, codigo, p.com, data), 0);
  const precos = ajustados(codigo, historico).filter(([d]) => d > ano && d <= data).map(([, v]) => v);
  const doPreco = { dy: tipo === "acao" || fundo ? pago / valor : null, pago, minimo: precos.length ? Math.min(...precos) : null, maximo: precos.length ? Math.max(...precos) : null };
  if (fundo) {
    // O informe do mês de um desdobramento já vem com as cotas novas. Um de mais de seis meses não serve para comparar com o preço de hoje.
    const [em, informado] = pontosDe(historico.series[`${codigo} patrimonio`]).at(-1) ?? [], vpa = em && em >= somaMeses(data, -6) ? informado! / virou(eventos, codigo, somaMeses(em, 1), data) : null;
    return { ...doPreco, em: vpa === null ? null : em!, vpa, pvp: dividido(valor, vpa), pl: null, lpa: null, roe: null, margem: null, mercado: null, receita: null, lucro: null, cresceReceita: null, cresceLucro: null };
  }
  const b = tipo === "acao" ? balancos[0] : undefined, agora = dozeMeses(balancos), umAno = b ? balancos.findIndex((x) => x.fim.slice(0, 7) === mesDe(b.fim, -12)) : -1, antes = umAno > 0 ? dozeMeses(balancos, umAno) : undefined;
  const comAcoes = b && balancos.find((x) => x.acoes && x.fim >= somaMeses(b.fim, -12)), unidade = /^(?!IGTI)[A-Z0-9]{4}[3-8]B?$/.test(codigo) ? 1 : UNITS[codigo]; // a preferencial do Iguatemi vale por três ordinárias, e nem toda unit termina em 11
  const acoes = comAcoes && unidade ? (comAcoes.acoes! * virou(eventos, codigo, comAcoes.fim, data)) / unidade : null; // quantos papéis como este dariam a empresa inteira
  const lucro = (b && agora?.lucro) ?? null, receita = (b && agora?.receita) ?? null, patrimonio = b?.patrimonio ?? null, lpa = dividido(lucro, acoes), vpa = dividido(patrimonio, acoes);
  const cresce = (hoje: number | null, ontem?: number | null) => (hoje !== null && ontem && ontem > 0 ? hoje / ontem - 1 : null); // de prejuízo para lucro não há porcentagem que faça sentido
  return {
    ...doPreco, em: b?.fim ?? null, receita, lucro, lpa, vpa, pl: dividido(valor, lpa), pvp: dividido(valor, vpa), mercado: acoes && acoes * valor,
    roe: patrimonio && patrimonio > 0 ? dividido(lucro, patrimonio) : null, margem: receita && receita > 0 ? dividido(lucro, receita) : null, cresceReceita: cresce(receita, antes?.receita), cresceLucro: cresce(lucro, antes?.lucro),
  };
}
export type Indicadores = ReturnType<typeof indicadores>;
