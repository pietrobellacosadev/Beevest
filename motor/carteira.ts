/** O cálculo das carteiras. Roda igual no navegador, para mostrar, e no servidor, para conferir antes de gravar. */
export const TIPOS = ["compra", "venda", "aporte", "resgate", "desdobramento"] as const;
export type Tipo = (typeof TIPOS)[number];
/** O que cada campo quer dizer em cada tipo está em db/migrations/0004_carteiras.sql. */
export type Movimentacao = { id: number; tipo: Tipo; codigo: string | null; data: string; quantidade: number; valor: number; taxas: number };
export type Ativo = { codigo: string; tipo: string; nome: string; valor: number; data: string; vencimento?: string | null };
export type Posicao = { codigo: string; quantidade: number; custo: number };

export const semAtivo = (tipo: Tipo) => tipo === "aporte" || tipo === "resgate";
/** O dia no Brasil: é o do pregão, e o mesmo para o aparelho e o servidor, onde quer que a pessoa esteja. */
export const hoje = () => new Date().toLocaleDateString("sv", { timeZone: "America/Sao_Paulo" });
export const diaBr = (data: string) => data.split("-").reverse().join("/");
/** Como um ativo aparece nas listas: os títulos têm nome, e o resto, código. */
export const nomeDe = (a: Pick<Ativo, "codigo" | "tipo" | "nome">) => (a.tipo === "tesouro" || a.tipo === "rendafixa" ? a.nome : a.codigo);
export const quantos = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 8 });
/** 0,1 + 0,2 dá 0,30000000000000004: sem isto, vender tudo deixaria um farelo. */
const semFarelo = (n: number) => Math.round(n * 1e8) / 1e8;

/** No mesmo dia, o desdobramento já vale na abertura do pregão; compras e vendas seguem a ordem em que foram anotadas. */
const ordena = (movs: Movimentacao[]) => movs.toSorted((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : ORDEM[a.tipo] - ORDEM[b.tipo] || (a.id < b.id ? -1 : 1)));
const ORDEM: Record<Tipo, number> = { desdobramento: 0, compra: 1, venda: 1, aporte: 2, resgate: 2 };

/**
 * O que sobrou de cada ativo, o dinheiro parado e o primeiro `problema`, se houver.
 * A venda tira do custo pelo preço médio, como a Receita Federal pede: ela não muda o preço médio do que fica.
 * O que se compra além do dinheiro parado conta como dinheiro que veio de fora, então quem só anota as compras nunca fica devendo.
 */
export function resume(movs: Movimentacao[]) {
  let fim: Dia | undefined;
  for (const dia of diaADia(movs)) fim = dia;
  return {
    posicoes: [...(fim?.posicoes.values() ?? [])].filter((p) => p.quantidade).map(({ pico, vendas, ...p }): Posicao => p),
    vendas: new Map([...(fim?.posicoes.values() ?? [])].filter((p) => p.vendas).map((p) => [p.codigo, p.vendas])), // o lucro do que já foi vendido
    caixa: fim?.caixa ?? 0, problema: fim?.problema ?? "",
  };
}

/** `entrou` e `saiu` são o dinheiro que veio de fora da carteira no dia e o que voltou para fora. */
export type Dia = { data: string; posicoes: Map<string, Posicao & { pico: number; vendas: number }>; caixa: number; entrou: number; saiu: number; problema: string };
/** A carteira no fim de cada dia com movimentação. O mesmo mapa de posições segue para o dia seguinte: quem precisar guardar, copia. */
export function* diaADia(movs: Movimentacao[]): Generator<Dia> {
  const posicoes: Dia["posicoes"] = new Map(); // `pico`: a maior quantidade que já houve, de onde vem o erro das somas
  let caixa = 0, problema = "";
  const acusa = (texto: string) => { problema ||= texto; };
  // O dinheiro fecha por dia: quem vende um ativo para comprar outro não precisa anotar nessa ordem.
  for (const [data, doDia] of Map.groupBy(ordena(movs), (m) => m.data)) {
    let resgatado = 0, aportado = 0;
    const adiadas = new Set<Movimentacao>();
    for (const m of doDia) {
      const { tipo, codigo, quantidade, valor, taxas } = m;
      const total = quantidade * valor;
      if (tipo === "aporte") { caixa += total; aportado += total; }
      else if (tipo === "resgate") resgatado += total;
      else {
        const p = posicoes.get(codigo!) ?? { codigo: codigo!, quantidade: 0, custo: 0, pico: 0, vendas: 0 };
        posicoes.set(codigo!, p);
        if (tipo === "compra") {
          p.quantidade = semFarelo(p.quantidade + quantidade);
          p.pico = Math.max(p.pico, p.quantidade);
          p.custo += total + taxas;
          caixa -= total + taxas;
        } else if (tipo === "desdobramento") {
          if (!p.quantidade) acusa(`Em ${diaBr(data)} a carteira não tinha ${codigo} para desdobrar.`);
          p.quantidade = semFarelo((p.quantidade * quantidade) / valor);
          p.pico *= quantidade / valor;
        } else {
          // Com dezenas de milhões de unidades, a soma já não é exata na oitava casa.
          const sobra = p.quantidade - quantidade, erro = p.pico * 1e-14;
          // Vendeu e comprou no mesmo dia, mas anotou a venda antes: ela espera as compras do dia.
          if (sobra < -erro && !adiadas.has(m)) { adiadas.add(m); doDia.push(m); continue; }
          if (sobra < -erro) acusa(`Em ${diaBr(data)} a carteira tinha ${quantos(p.quantidade)} de ${codigo}, menos do que os ${quantos(quantidade)} vendidos.`);
          const fica = sobra > erro ? semFarelo(sobra) : 0;
          const custo = fica && (p.custo * fica) / p.quantidade;
          p.vendas += total - taxas - (p.custo - custo);
          p.custo = custo;
          p.quantidade = fica;
          caixa += total - taxas;
        }
      }
    }
    const falta = Math.max(0, -caixa); // o que se comprou além do dinheiro parado
    caixa = Math.max(0, Math.round(caixa * 100) / 100);
    if (resgatado > caixa + 0.005) acusa(`Em ${diaBr(data)} a carteira tinha ${caixa.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} em dinheiro, menos do que o resgate.`);
    caixa = Math.max(0, Math.round((caixa - resgatado) * 100) / 100);
    yield { data, posicoes, caixa, entrou: aportado + falta, saiu: resgatado, problema };
  }
}

/** A carteira pelo último preço de cada ativo. O lucro é só do que ainda está nela, sem os dividendos. */
export function avalia(movs: Movimentacao[], ativos: Record<string, Ativo>) {
  const { posicoes, caixa, vendas } = resume(movs);
  const itens = posicoes.map((p) => {
    const ativo = ativos[p.codigo], valor = p.quantidade * ativo.valor;
    return { ...p, ativo, valor, lucro: valor - p.custo };
  }).sort((a, b) => b.valor - a.valor);
  const soma = (qual: "custo" | "valor") => itens.reduce((s, i) => s + i[qual], 0);
  const custo = soma("custo"), valor = soma("valor");
  return { itens, caixa, vendas, custo, total: valor + caixa, lucro: valor - custo };
}

/** Lê um número como se escreve no Brasil: "1.234,56". Sem vírgula, "10.5" é dez e meio e "1.500" é mil e quinhentos. `undefined` se não for número. */
export function numero(texto: string) {
  const t = texto.replace(/^R\$|\s/g, "");
  const [, inteiro, resto] = /^(\d{1,3}(?:\.\d{3})+|\d*)(?:,(\d*))?$/.exec(t) ?? [];
  if (/^0\.\d+$/.test(t) || (inteiro === undefined && /^\d+\.\d+$/.test(t))) return Number(t);
  return inteiro || resto ? Number(`${inteiro.replaceAll(".", "") || 0}.${resto || 0}`) : undefined;
}

/** Põe os pontos de milhar no que se digita; o que não é número fica como está, para o aviso mostrar. `colado`: veio tudo de uma vez, e um ponto ali pode ser o decimal de outro lugar. */
export function pontua(texto: string, colado = false) {
  let t = texto;
  if (colado) {
    t = t.trim().replace(/^R\$\s*/, "").replace(/^([1-9]\d{0,2})\.(\d{3}0+)$/, "$1$2"); // um zero a mais no fim de 1.000
    if (/^-?\d+\.\d+$/.test(t) && !/^-?[1-9]\d{0,2}\.\d{3}$/.test(t)) t = t.replace(".", ",");
  }
  const [, sinal, inteiro, resto = ""] = /^(-?)([\d.]*)(,\d*)?$/.exec(t) ?? [];
  return inteiro === undefined ? texto : sinal + inteiro.replaceAll(".", "").replace(/\B(?=(\d{3})+$)/g, ".") + resto;
}
/** O que mostrar quando a pessoa digita um ponto depois de `casa` algarismos: com três depois dele era de milhar, como no que é colado; senão, é a vírgula. `grupos`: antes dele já veio outro de milhar. */
export function comPonto(digitos: string, casa: number, grupos = false) {
  const inteiro = digitos.slice(0, casa), resto = digitos.slice(casa);
  return pontua(/^[1-9]/.test(inteiro) && (casa <= 3 || grupos ? /^\d{3}0*$/ : /^000+$/).test(resto) ? digitos : `${inteiro},${resto}`);
}
/** "1.234,5" → "1.234,50". Com duas casas ou mais, como nas criptomoedas, não mexe. */
export function centavos(texto: string) {
  const [, inteiro, casas = ""] = /^(-?[\d.]+)(?:,(\d*))?$/.exec(texto) ?? [];
  return inteiro === undefined || casas.length >= 2 ? texto : `${inteiro},${casas.padEnd(2, "0")}`;
}
