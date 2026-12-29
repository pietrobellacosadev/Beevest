import { diaADia, type Dia, type Movimentacao } from "./carteira.ts";

/** código → ano → "MM-DD" → valor, como no banco. */
export type Series = Record<string, Record<string, Record<string, number>>>;
/** Por papel e antes do imposto. Recebe quem o tinha no fim do dia `com`. */
export type Provento = { codigo: string; com: string; tipo: string; valor: number; pagamento: string | null };
/** No pregão seguinte a `data`, cada papel vira `fator` papéis. */
export type Evento = { codigo: string; data: string; tipo: string; fator: number };
export type Historico = { series: Series; proventos: Provento[]; eventos: Evento[] };

export const soma = (data: string, dias: number) => new Date(Date.parse(data) + dias * 864e5).toISOString().slice(0, 10);
/** O mesmo dia, meses depois ou antes. De 31 de março, um mês antes é 28 de fevereiro. */
export function somaMeses(data: string, meses: number) {
  const [a, m, d] = data.split("-").map(Number), ultimo = new Date(Date.UTC(a, m + meses, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + meses, Math.min(d, ultimo))).toISOString().slice(0, 10);
}

/** A série em ordem: [dia, valor]. */
export const pontosDe = (anos: Series[string] = {}) => Object.keys(anos).sort().flatMap((ano) => Object.keys(anos[ano]).sort().map((dia): [string, number] => [`${ano}-${dia}`, anos[ano][dia]]));
/** O valor de um dia, ou o último antes dele. */
export function leitor(anos?: Series[string]) {
  const pontos = pontosDe(anos);
  return (dia: string) => {
    let de = 0, ate = pontos.length;
    while (de < ate) { const meio = (de + ate) >> 1; if (pontos[meio][0] <= dia) de = meio + 1; else ate = meio; }
    return pontos[de - 1]?.[1];
  };
}

/** `cota` começa em 1 e só muda com o que os investimentos rendem, contando os proventos: aporte e resgate não mexem nela, como na cota de um fundo. */
export type Ponto = { data: string; valor: number; aplicado: number; proventos: number; cota: number };

/** O patrimônio dia a dia, de segunda a sexta, das carteiras somadas. */
export function evolucao(contas: Movimentacao[][], { series, proventos }: Pick<Historico, "series" | "proventos">, ate: string): Ponto[] {
  const deles = contas.map((movs) => ({ dias: diaADia(movs), datas: [...new Set(movs.map((m) => m.data))].sort(), hoje: undefined as Dia | undefined }));
  const comMovimento = new Set(deles.flatMap((k) => k.datas)), inicio = [...comMovimento].sort()[0];
  if (!inicio) return [];
  const preco = new Map<string, ReturnType<typeof leitor>>(), pagam = Map.groupBy(proventos, (p) => p.com);
  const precoDe = (codigo: string) => preco.get(codigo) ?? preco.set(codigo, leitor(series[codigo])).get(codigo)!;
  const pontos: Ponto[] = [];
  let cota = 1, antes = 0, aplicado = 0, aReceber = 0;
  for (let data = inicio; data <= ate; data = soma(data, 1)) {
    if (new Date(data).getUTCDay() % 6 === 0 && !comMovimento.has(data) && data !== ate) continue;
    let valor = 0, entrou = 0, saiu = 0, vem = 0;
    for (const k of deles) {
      while (k.datas[0] <= data) {
        k.datas.shift();
        k.hoje = k.dias.next().value as Dia;
        entrou += k.hoje.entrou;
        saiu += k.hoje.saiu;
      }
      if (!k.hoje) continue;
      valor += k.hoje.caixa;
      for (const p of k.hoje.posicoes.values()) if (p.quantidade) valor += p.quantidade * (precoDe(p.codigo)(data) ?? p.custo / p.quantidade); // antes da primeira cotação, vale o que foi pago
      for (const p of pagam.get(data) ?? []) vem += (k.hoje.posicoes.get(p.codigo)?.quantidade ?? 0) * p.valor;
    }
    const base = antes + entrou;
    if (base > 0.005) cota *= Math.max(0, valor + saiu + aReceber) / base;
    aplicado += entrou - saiu;
    pontos.push({ data, valor, aplicado, proventos: aReceber, cota });
    [antes, aReceber] = [valor, vem]; // no pregão seguinte o papel já abre sem o provento, e o preço cai o mesmo tanto
  }
  return pontos;
}

/** Quanto `codigo` rendeu desde a primeira data, começando em 1. O CDI vem em % ao dia, o IPCA e o IGP-M em % no mês, e o resto, em preço. */
export function acumula(codigo: string, series: Series, datas: string[]): number[] {
  const pontos = pontosDe(series[codigo]), [inicio] = datas;
  if (!/^(CDI|IPCA|IGPM)$/.test(codigo)) {
    const le = leitor(series[codigo]), base = le(inicio) ?? pontos[0]?.[1];
    return datas.map((d) => (le(d) ?? base) / base);
  }
  const mensal = codigo !== "CDI";
  /** A parte do mês que já passou no fim do dia. */
  const parte = (mes: string, dia: string) => (dia.slice(0, 7) > mes ? 1 : dia.slice(0, 7) < mes ? 0 : +dia.slice(8) / new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5), 0)).getUTCDate());
  let i = pontos.findIndex(([d]) => (mensal ? d.slice(0, 7) >= inicio.slice(0, 7) : d > inicio)), fator = 1;
  if (i < 0) i = pontos.length;
  return datas.map((dia) => {
    if (!mensal) {
      while (i < pontos.length && pontos[i][0] <= dia) fator *= 1 + pontos[i++][1] / 100;
      return fator;
    }
    let f = 1;
    for (let j = i; j < pontos.length && pontos[j][0].slice(0, 7) <= dia.slice(0, 7); j++) {
      const mes = pontos[j][0].slice(0, 7);
      f *= (1 + pontos[j][1] / 100) ** (parte(mes, dia) - parte(mes, inicio));
    }
    return f;
  });
}

/** O rendimento de cada mês, `{"2026": [undefined, 0.012, …]}`, e o do ano na 13ª casa. */
export function porMes(pontos: Ponto[]) {
  const fins = new Map<string, number>(), anos: Record<string, (number | undefined)[]> = {};
  for (const p of pontos) fins.set(p.data.slice(0, 7), p.cota);
  let antes = 1, viradaDoAno = 1;
  for (const [mes, cota] of fins) {
    const [ano, m] = mes.split("-"), linha = (anos[ano] ??= ((viradaDoAno = antes), Array(13).fill(undefined)));
    linha[+m - 1] = cota / antes - 1;
    linha[12] = cota / viradaDoAno - 1;
    antes = cota;
  }
  return anos;
}

export type Recebimento = Provento & { quantidade: number; total: number; recebido: boolean };
/** Os proventos que cabem a estas carteiras. Os antigos vêm sem a data do pagamento e contam como recebidos. */
export function recebimentos(contas: Movimentacao[][], proventos: Provento[], hoje: string): Recebimento[] {
  const tinha = contas.map((movs) => {
    const mudancas = new Map<string, [string, number][]>();
    for (const dia of diaADia(movs)) for (const p of dia.posicoes.values()) {
      const lista = mudancas.get(p.codigo) ?? mudancas.set(p.codigo, []).get(p.codigo)!;
      if (lista.at(-1)?.[1] !== p.quantidade) lista.push([dia.data, p.quantidade]);
    }
    return (codigo: string, dia: string) => mudancas.get(codigo)?.findLast(([d]) => d <= dia)?.[1] ?? 0;
  });
  return proventos.filter((p) => p.com <= hoje).map((p) => {
    const quantidade = tinha.reduce((s, q) => s + q(p.codigo, p.com), 0);
    return { ...p, quantidade, total: quantidade * p.valor, recebido: p.pagamento ? p.pagamento <= hoje : p.com < soma(hoje, -365) };
  }).filter((p) => p.quantidade > 0).sort((a, b) => ((a.pagamento ?? a.com) < (b.pagamento ?? b.com) ? -1 : 1));
}

/** Os desdobramentos que a bolsa fez e a pessoa ainda não registrou: sem eles, a quantidade e o resultado ficam errados. */
export function faltaRegistrar(movs: Movimentacao[], eventos: Evento[], hoje: string) {
  return eventos.filter((e) => e.data < hoje).flatMap((e) => {
    const ate = movs.filter((m) => m.data <= e.data);
    let quantidade = 0;
    for (const dia of diaADia(ate)) quantidade = dia.posicoes.get(e.codigo)?.quantidade ?? 0;
    // A pessoa pode ter usado a data do anúncio ou a do dia em que as novas entraram na conta.
    const registrado = movs.some((m) => m.tipo === "desdobramento" && m.codigo === e.codigo && m.data >= soma(e.data, -10) && m.data <= soma(e.data, 20));
    if (!quantidade || registrado) return [];
    let dia = soma(e.data, 1);
    while (new Date(dia).getUTCDay() % 6 === 0) dia = soma(dia, 1);
    const inteiro = (n: number) => Math.abs(n - Math.round(n)) < 1e-6 && Math.round(n);
    const [valor, vira] = inteiro(e.fator) ? [1, inteiro(e.fator) as number] : inteiro(1 / e.fator) ? [inteiro(1 / e.fator) as number, 1] : [100, Math.round(e.fator * 1e10) / 1e8];
    return [{ ...e, dia, valor, vira, quantidade }];
  });
}
