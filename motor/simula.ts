import { somaMeses } from "./evolucao.ts";
import { imposto, regressiva, type Titulo } from "./rendafixa.ts";

/** `taxa` e `inflacao` em % ao ano. O aporte entra no fim de cada mês. Com `inflacao`, tudo sai no dinheiro de hoje, e o aporte sobe junto com os preços. */
export type Plano = { inicial: number; aporte: number; taxa: number; inflacao?: number };
const fator = (aoAno: number, meses: number) => (1 + aoAno / 100) ** (meses / 12);
/** Quanto a taxa rende acima da inflação, em % ao ano. */
export const acima = (taxa: number, inflacao: number) => ((1 + taxa / 100) / (1 + inflacao / 100) - 1) * 100;

/** Quanto uma taxa ao ano rende em um mês, em %. */
export const aoMes = (taxa: number) => (fator(taxa, 1) - 1) * 100;

/** O que se tem no fim de cada mês, do começo até `meses`. */
export function cresce({ inicial, aporte, taxa, inflacao = 0 }: Plano, meses: number) {
  const rende = fator(acima(taxa, inflacao), 1), pontos = [{ aplicado: inicial, total: inicial }];
  for (let m = 1; m <= meses; m++) pontos.push({ aplicado: inicial + aporte * m, total: pontos[m - 1].total * rende + aporte });
  return pontos;
}

/** O total depois do imposto de renda da renda fixa, que cai conforme a idade de cada aporte e incide também sobre a parte que só repõe a inflação. */
export function semImposto({ inicial, aporte, taxa, inflacao = 0 }: Plano, meses: number) {
  const fica = (valor: number, mes: number) => {
    const idade = meses - mes, entrou = valor * fator(inflacao, mes), saiu = entrou * fator(taxa, idade);
    return (saiu - (saiu - entrou) * regressiva(Math.round(idade * 30.44)) / 100) / fator(inflacao, meses);
  };
  let total = fica(inicial, 0);
  for (let m = 1; m <= meses; m++) total += fica(aporte, m);
  return total;
}

/** Quanto se guarda por mês e a renda fixa em que o dinheiro fica. */
export type Cofrinho = { mensal: number } & Pick<Titulo, "tipo" | "indice" | "taxa">;
/** Quanto a renda fixa rende em % ao ano, com o CDI e a inflação de hoje, também em % ao ano. Nada, se faltar o índice dela. */
export function aoAno({ indice, taxa }: Pick<Titulo, "indice" | "taxa">, cdi?: number, inflacao?: number) {
  const junta = (indice?: number) => (indice === undefined ? undefined : ((1 + indice / 100) * (1 + taxa / 100) - 1) * 100);
  if (indice === "cdi") return cdi === undefined ? undefined : ((1 + (((1 + cdi / 100) ** (1 / 252) - 1) * taxa) / 100) ** 252 - 1) * 100;
  return indice === "pre" ? taxa : junta(indice === "ipca" ? inflacao : cdi);
}
/** Um cofrinho daqui a `meses`: o que já está nele e um depósito no fim de cada mês, com o imposto de cada um pela idade que terá. `taxa` em % ao ano. */
export function guardando(depositos: (Pick<Titulo, "tipo" | "inicio" | "isento" | "valor"> & { bruto: number })[], { mensal, tipo }: Pick<Cofrinho, "mensal" | "tipo">, taxa: number, meses: number, dia: string) {
  const fim = somaMeses(dia, meses), todos = [...depositos.map((d) => ({ ...d, falta: meses })), ...Array.from({ length: mensal ? meses : 0 }, (_, i) => ({ tipo, inicio: somaMeses(dia, i + 1), isento: false, valor: mensal, bruto: mensal, falta: meses - i - 1 }))];
  return todos.reduce((s, d) => { const total = d.bruto * fator(taxa, d.falta); return { aplicado: s.aplicado + d.valor, total: s.total + total, liquido: s.liquido + imposto(d, total, fim).liquido }; }, { aplicado: 0, total: 0, liquido: 0 });
}

const SECULO = 1200;
/** Em quantos meses o plano chega a `meta`. Nada, se não chegar em cem anos. */
export function quandoChega(plano: Plano, meta: number) {
  const m = cresce(plano, SECULO).findIndex((p) => p.total >= meta - 0.005);
  return m < 0 ? undefined : m;
}
/** Quantos meses faltam de `dia` até o mês do `prazo` (2028-12). No próprio mês, ainda dá para um aporte; depois dele, é negativo ou zero. */
export const mesesAte = (dia: string, prazo: string) => { const n = (d: string) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)), m = n(prazo) - n(dia); return m === 0 ? 1 : m; };
/** O aporte por mês que leva a `meta` em `meses`. */
export function aportePara({ inicial, taxa, inflacao = 0 }: Omit<Plano, "aporte">, meta: number, meses: number) {
  const real = acima(taxa, inflacao), mes = fator(real, 1) - 1, falta = meta - inicial * fator(real, meses);
  return Math.max(0, mes ? (falta * mes) / (fator(real, meses) - 1) : falta / meses);
}
