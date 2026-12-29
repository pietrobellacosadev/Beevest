/** Um investimento da carteira. `giro` é quanto o papel negociou no último pregão, em reais; `sai` diz se o título pode ser resgatado em poucos dias. */
export type Parte = { codigo: string; tipo: string; valor: number; giro?: number | null; sai?: boolean };

/** De 0 a 1 conforme `v` vai de `de` até `ate`. */
const faixa = (v: number, de: number, ate: number) => Math.min(1, Math.max(0, (v - de) / (ate - de)));
/** Os ETFs que seguem uma coisa só, como bitcoin, ouro ou dólar. shortcut: lista feita à mão; um novo conta como ETF comum até entrar aqui. */
const DE_UMA_SO = /^(ABTC|BBOI|BITC|BITH|BITI|COIN|CORN|DIGY|DOLA|DOLB|DOLX|DORO|EBIT|EETH|ETHE|ETHY|GBIT|GBTC|GLDI|GLDX|GOLB|GOLD|GOLX|HODL|HYPH|HYPL|NBIT|OROF|OURO|PRAF|QBTC|QETH|QSOL|SLVR|SOLH|XBIT|XETH|XRPH)11$/;
/** Quantas partes iguais dariam a mesma divisão: nove décimos em um só e o resto em outro valem por 1,2, e não por 2. */
const efetivos = (pesos: number[]) => 1 / pesos.reduce((s, p) => s + p * p, 0);
/** Um ETF ou outro fundo já reúne muitos papéis, e o Tesouro e o dinheiro não dependem de uma empresa. */
const ESPALHADO = /^(tesouro|caixa)$/, variado = (a: { nome: string; tipo: string }) => /^(etf|fundo)$/.test(a.tipo) && !DE_UMA_SO.test(a.nome), NA_BOLSA = /^(acao|fii|fiagro|etf|bdr|fundo)$/;
export const PESOS = { diversificacao: 40, concentracao: 35, liquidez: 25 } as const;

/** A nota da carteira, de 0 a 100, e o que levou a ela. */
export function score(partes: Parte[], caixa: number) {
  const todas = [...partes, ...(caixa > 0.005 ? [{ codigo: "", tipo: "caixa", valor: caixa }] : [])].filter((p) => p.valor > 0), total = todas.reduce((s, p) => s + p.valor, 0);
  if (!total) return;
  const junta = (por: (p: Parte) => string) => [...Map.groupBy(todas, por)].map(([nome, l]) => ({ nome, tipo: l[0].tipo, valor: l.reduce((s, p) => s + p.valor, 0) })).map((l) => ({ ...l, peso: l.valor / total })).sort((a, b) => b.valor - a.valor);
  const classes = junta((p) => p.tipo), ativos = junta((p) => p.codigo).filter((a) => a.tipo !== "caixa"), sozinhos = ativos.filter((a) => !ESPALHADO.test(a.tipo) && !variado(a));
  const nClasses = efetivos(classes.map((c) => c.peso)), nAtivos = efetivos(junta((p) => p.codigo).flatMap((a) => (variado(a) ? Array<number>(10).fill(a.peso / 10) : [a.peso])));
  const maior = sozinhos[0]?.peso ?? 0, tres = sozinhos.slice(0, 3).reduce((s, a) => s + a.peso, 0);
  // Na bolsa, dá para vender em um dia, sem derrubar o preço, até uns 10% do que o papel gira.
  const rapido = junta((p) => p.codigo).reduce((s, a) => { const l = todas.filter((p) => p.codigo === a.nome); return s + (NA_BOLSA.test(a.tipo) ? (a.valor <= (l[0].giro ?? 0) * 0.1 ? a.peso : 0) : /^(tesouro|cripto|caixa)$/.test(a.tipo) || l[0].sai ? a.peso : 0); }, 0);
  const notas = { diversificacao: (faixa(nClasses, 1, 3) + faixa(nAtivos, 1, 10)) / 2, concentracao: 0.6 * (1 - faixa(maior, 0.1, 0.5)) + 0.4 * (1 - faixa(tres, 0.3, 0.8)), liquidez: faixa(rapido, 0, 0.5) };
  const cem = (n: number) => Math.round(n * 100);
  return {
    nota: Math.round(Object.entries(PESOS).reduce((s, [q, peso]) => s + notas[q as keyof typeof PESOS] * peso, 0)),
    notas: { diversificacao: cem(notas.diversificacao), concentracao: cem(notas.concentracao), liquidez: cem(notas.liquidez) },
    total, classes, ativos, sozinhos, nClasses, nAtivos, maior, tres, rapido,
  };
}
export const faixaDaNota = (nota: number) => (nota >= 75 ? "Bem equilibrada" : nota >= 50 ? "Equilíbrio razoável" : "Pouco equilibrada");
