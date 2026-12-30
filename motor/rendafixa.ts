import type { Movimentacao } from "./carteira.ts";
import { util, uteis } from "./calendario.ts";
import { pontosDe, type Series, soma, somaMeses } from "./evolucao.ts";

export const TITULOS = { cdb: "CDB ou RDB", lci: "LCI", lca: "LCA", lig: "LIG", cri: "CRI", cra: "CRA", lc: "Letra de câmbio", debenture: "Debênture", incentivada: "Debênture incentivada", outro: "Outro" } as const;
export const RENDE = { cdi: "% do CDI", cdimais: "CDI + taxa", pre: "Prefixado", ipca: "IPCA + taxa" } as const;
export type TipoDeTitulo = keyof typeof TITULOS;
/** O que cada campo quer dizer está em db/migrations/0007_renda_fixa.sql. */
export type Titulo = { id: number; nome: string; tipo: TipoDeTitulo; indice: keyof typeof RENDE; taxa: number; valor: number; inicio: string; vencimento: string; diaria: boolean; isento: boolean; fim: string | null; recebido: number | null; /** O cofrinho de que ele é um depósito. */ meta: number | null };

/** Nas contas da carteira, um título é um ativo com uma unidade só, comprada na aplicação e vendida no resgate. */
export const codigoDe = (id: number) => `RF ${id}`;
export const ehTitulo = (codigo: string) => codigo.startsWith("RF ");
export const movsDe = (t: Pick<Titulo, "id" | "valor" | "inicio" | "fim" | "recebido">): Movimentacao[] => {
  const comum = { codigo: codigoDe(t.id), quantidade: 1, taxas: 0 };
  return [{ ...comum, id: -2 * t.id, tipo: "compra", data: t.inicio, valor: t.valor }, ...(t.fim ? [{ ...comum, id: -2 * t.id + 1, tipo: "venda" as const, data: t.fim, valor: t.recebido! }] : [])];
};

const diasDoMes = (dia: string) => new Date(Date.UTC(+dia.slice(0, 4), +dia.slice(5, 7), 0)).getUTCDate();
/** Quanto o título vale, antes do imposto, em cada dia útil até `ate`, o resgate ou o vencimento. O CDI e o IPCA que ainda não saíram não entram. */
// shortcut: o rendimento fica todo para o fim; título que paga juros a cada semestre precisa ganhar uma lista de pagamentos.
export function curva(t: Pick<Titulo, "indice" | "taxa" | "valor" | "inicio" | "vencimento" | "fim">, { CDI, IPCA }: Series, ate: string): Series[string] {
  const fim = [ate, t.vencimento, t.fim ?? ate].sort()[0], anos: Series[string] = {}, porDia = (1 + t.taxa / 100) ** (1 / 252);
  let v = t.valor;
  for (let d = t.inicio; d <= fim; d = soma(d, 1)) {
    const ano = d.slice(0, 4), dia = d.slice(5);
    if (t.indice === "ipca" && d > t.inicio) v *= (1 + (IPCA?.[ano]?.[`${dia.slice(0, 2)}-01`] ?? 0) / 100) ** (1 / diasDoMes(d));
    const abre = util(d);
    if (abre || d === t.inicio || d === fim) (anos[ano] ??= {})[dia] = v;
    if (t.indice === "pre" || t.indice === "ipca") { if (abre) v *= porDia; }
    else {
      const cdi = CDI?.[ano]?.[dia];
      if (cdi !== undefined) v *= t.indice === "cdi" ? 1 + (cdi / 100) * (t.taxa / 100) : (1 + cdi / 100) * porDia;
    }
  }
  return anos;
}

/** Quanto do rendimento o IOF leva em cada um dos 30 primeiros dias, em %. */
const IOF = [96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20, 16, 13, 10, 6, 3];
/** A alíquota da renda fixa, em %, conforme os dias aplicados. */
export const regressiva = (dias: number) => (dias <= 180 ? 22.5 : dias <= 360 ? 20 : dias <= 720 ? 17.5 : 15);
/** O imposto de quem resgata em `dia`. A tabela regressiva não mudou em 2027; as letras e os certificados emitidos desde então pagam 5% (Lei 15.588/2026). */
export function imposto(t: Pick<Titulo, "tipo" | "inicio" | "isento" | "valor">, bruto: number, dia: string) {
  const dias = Math.round((Date.parse(dia) - Date.parse(t.inicio)) / 864e5), novas = /^(lci|lca|lig|cri|cra)$/.test(t.tipo), rende = Math.max(0, bruto - t.valor);
  const ir = t.tipo === "incentivada" ? 0 : novas ? (t.inicio < "2027-01-01" || t.isento ? 0 : 5) : regressiva(dias);
  const iof = /^(cdb|lc|outro)$/.test(t.tipo) ? rende * (IOF[Math.max(1, dias) - 1] ?? 0) / 100 : 0;
  return { aliquota: ir, iof, liquido: bruto - iof - ((rende - iof) * ir) / 100 };
}

/** Quanto daria no vencimento se, até lá, o CDI ficasse como o último e o IPCA repetisse os últimos 12 meses. */
export function noVencimento(t: Pick<Titulo, "tipo" | "indice" | "taxa" | "inicio" | "isento" | "valor" | "vencimento">, agora: number, { CDI, IPCA }: Series, hoje: string) {
  const dias = uteis(hoje, t.vencimento), anos = dias / 252, aoAno = (1 + t.taxa / 100) ** anos;
  const cdi = pontosDe(CDI).at(-1)?.[1] ?? 0, meses = pontosDe(IPCA).slice(-12), ipca = meses.reduce((f, [, v]) => f * (1 + v / 100), 1);
  // `agora` só tem a inflação dos meses já divulgados: a estimativa continua de onde eles param.
  const desde = meses.length ? [somaMeses(meses.at(-1)![0], 1), t.inicio].sort()[1] : hoje, semInflacao = (Date.parse(t.vencimento) - Date.parse(desde)) / 864e5 / 365;
  const bruto = agora * (t.indice === "cdi" ? (1 + (cdi / 100) * (t.taxa / 100)) ** dias : t.indice === "cdimais" ? (1 + cdi / 100) ** dias * aoAno : t.indice === "pre" ? aoAno : ipca ** semInflacao * aoAno);
  return { bruto, ...imposto(t, bruto, t.vencimento) };
}
