import { type Movimentacao } from "./carteira.ts";
import { acumula, type Historico, noPregao, type Ponto, pontosDe, recebimentos, soma } from "./evolucao.ts";

export type Resultado = NonNullable<ReturnType<typeof noPeriodo>>;
/**
 * O que aconteceu com as carteiras depois de um dia e até outro: por papel, no total e contra os índices.
 * `dias` é 1 para o último pregão, ou quantos dias para trás. Os dois limites são dias da evolução, que pula o fim de semana: assim as criptomoedas, que não param, contam os mesmos dias no lucro e na rentabilidade.
 */
export function noPeriodo(contas: Movimentacao[][], historico: Pick<Historico, "series" | "eventos" | "proventos">, pontos: Ponto[], ultimo: string, dias: number, hoje: string) {
  const f = pontos.findLastIndex((p) => p.data <= ultimo);
  if (f < 0) return undefined; // nenhum pregão desde a primeira compra
  const alvo = Date.parse(pontos[f].data) - dias * 864e5, i = dias === 1 ? f - 1 : pontos.findLastIndex((p) => Date.parse(p.data) <= alvo);
  // Quem começou dentro do período parte da véspera da primeira compra, com a cota ainda em 1.
  const janela = i < 0 ? [{ ...pontos[0], data: soma(pontos[0].data, -1), cota: 1 }, ...pontos.slice(0, f + 1)] : pontos.slice(i, f + 1), de = janela[0].data, ate = janela.at(-1)!.data, datas = janela.map((p) => p.data), dentro = (d: string) => d > de && d <= ate;
  const comPreco = [...new Set(contas.flat().flatMap((m) => m.codigo ?? []))].flatMap((c) => pontosDe(historico.series[c]).flatMap(([d]) => (dentro(d) ? [d] : [])));
  const porPapel = [...Map.groupBy([...new Set(comPreco)].sort().flatMap((d) => noPregao(contas, historico, d)), (m) => m.codigo)]
    .map(([codigo, l]) => ({ codigo, lucro: l.reduce((s, m) => s + m.lucro, 0), muda: l.reduce((v, m) => v * (1 + m.muda), 1) - 1 })).sort((a, b) => Math.abs(b.lucro) - Math.abs(a.lucro));
  const indices = (["CDI", "IBOV"] as const).filter((c) => pontosDe(historico.series[c]).some(([d]) => dentro(d))).map((codigo) => ({ codigo, muda: acumula(codigo, historico.series, datas).at(-1)! - 1 }));
  return { de, ate, porPapel, indices, lucro: porPapel.reduce((s, m) => s + m.lucro, 0), rendeu: janela.at(-1)!.cota / janela[0].cota - 1, recebidos: recebimentos(contas, historico.proventos, hoje).filter((r) => r.pagamento && dentro(r.pagamento)) };
}
