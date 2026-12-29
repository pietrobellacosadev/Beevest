import { numerosDe } from "./guarda.ts";

/** O que a IA copiou da nota, do jeito que está escrito nela. */
export type Copiado = { data?: unknown; tipo?: unknown; papel?: unknown; quantidade?: unknown; preco?: unknown };
/** `certo` só quando há no documento uma linha com o papel, a quantidade, o preço, o total e a mesma ponta (compra ou venda), e ela ainda não serviu a outra operação. */
export type Operacao = { data: string; tipo: "compra" | "venda"; papel: string; codigo?: string; quantidade: number; preco: number; certo: boolean };

const valor = (v: unknown) => { const [n, ...mais] = numerosDe(String(v ?? "").trim()); return n && !mais.length ? n.valor : NaN; };
const junta = (t: string) => t.replace(/\s+/g, " ").toUpperCase();
/** O código que está escrito no nome do papel. O F do fim é do mercado fracionário: PETR4F é PETR4. */
export const codigoNo = (papel: string) => /(?<![A-Z0-9])([A-Z][A-Z0-9]{3}(?:3|4|5|6|7|8|11|31|32|33|34|35|39)B?)F?(?![A-Z0-9])/.exec(papel.toUpperCase())?.[1];

/** Confere cada linha que a IA copiou contra o texto do documento. As contas são daqui, não dela. */
export function operacoes(copiadas: Copiado[], texto: string): Operacao[] {
  // A data fica no cabeçalho; o resto, na mesma linha. Se o PDF vier com as colunas quebradas, sobra um aviso a mais, e não um selo falso.
  const tudo = junta(texto), linhas = texto.split("\n").map((l) => ({ texto: junta(l), numeros: numerosDe(l).map((n) => n.valor), ponta: /(?<![\p{L}\d])(COMPRA|VENDA|C|V)(?![\p{L}\d])/u.exec(junta(l))?.[1][0], usada: false })), limpo = (v: unknown) => junta(String(v ?? "")).trim();
  return copiadas.flatMap((o) => {
    const quantidade = valor(o.quantidade), preco = valor(o.preco), [, d, m, a] = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(o.data ?? "")) ?? [], data = a ? `${a}-${m.padStart(2, "0")}-${d.padStart(2, "0")}` : "", papel = String(o.papel ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!(quantidade > 0) || !(preco > 0) || !papel || !/^(compra|venda)$/.test(String(o.tipo))) return [];
    const total = quantidade * preco, codigo = codigoNo(papel), linha = linhas.find((l) => !l.usada && l.ponta === (o.tipo === "compra" ? "C" : "V") && [o.quantidade, o.preco, o.papel].every((v) => l.texto.includes(limpo(v))) && l.numeros.some((v) => Math.abs(v - total) < 0.011));
    if (linha) linha.usada = true;
    return [{ data, tipo: o.tipo as Operacao["tipo"], papel, ...(codigo && { codigo }), quantidade, preco, certo: !!data && !!linha && tudo.includes(limpo(o.data)) }];
  });
}

/** Divide os custos da nota pelas operações, conforme o tamanho de cada uma. Os centavos que sobram vão para a última. */
export function rateia(total: number, valores: number[]) {
  const soma = valores.reduce((s, v) => s + v, 0), centavos = Math.round(total * 100);
  let dado = 0;
  return valores.map((v, i) => { const parte = i === valores.length - 1 ? centavos - dado : soma ? Math.floor((centavos * v) / soma) : 0; dado += parte; return parte / 100; });
}
