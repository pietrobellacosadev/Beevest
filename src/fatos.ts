import { avalia, diaBr, hoje, nomeDe, quantos } from "../motor/carteira.ts";
import { acumula, faltaRegistrar, type Historico, noPregao, type Ponto, pontosDe, recebimentos, soma, somaMeses } from "../motor/evolucao.ts";
import { ajustados, type Balanco, indicadores, pagaPorFora, porAno, retorno, saltoSemAviso } from "../motor/indicadores.ts";
import { cita } from "../motor/noticias.ts";
import type { Resultado } from "../motor/periodo.ts";
import { RENDE, TITULOS } from "../motor/rendafixa.ts";
import { faixaDaNota, type score } from "../motor/score.ts";
import type { Fundamentos } from "./Ativo.tsx";
import { buscaHistorico, INDICES, leJson } from "./busca.ts";
import type { Dados } from "./carteiras.ts";
import type { Cotacao } from "./Cotacoes.tsx";
import { CLASSES, ultimoPregao } from "./Resumo.tsx";
import { numero, porcento, preco, taxa, taxaDe } from "./ui.tsx";

/** Os números que a BeeAI recebe, já calculados e escritos como na tela. Daqui não saem o nome, o e-mail nem os nomes das carteiras. */
const reais = (v: number) => preco(Math.round(v * 100) / 100);
const cem = (v: number) => `${Math.round(v * 100)}%`;
const MUITOS = 30;
const corta = (linhas: string[], maximo = MUITOS) => (linhas.length > maximo ? [...linhas.slice(0, maximo), `(e mais ${linhas.length - maximo} que não couberam aqui)`] : linhas);

/** Enquanto um desdobramento não é registrado, a quantidade está errada: o que depende dela não vai para a BeeAI. */
const falta = (nomes: string[]) => `Atenção: a bolsa mudou a quantidade de ${nomes.join(", ")} e isso ainda não foi registrado na carteira. Até lá, patrimônio, lucro e rentabilidade estão errados.`;
const dias = (r: Resultado, semana: boolean) => (semana ? `de ${diaBr(soma(r.de, 1))} a ${diaBr(r.ate)}` : `o pregão de ${diaBr(r.ate)}, contra o preço anterior de cada investimento`);
export function doPeriodo(semana: boolean, r: Resultado, dados: Dados, total: number, virao: ReturnType<typeof recebimentos>, noticias: { titulo: string; fonte: string; meus: { codigo: string; nome: string; tipo: string }[] }[] | undefined, faltam: string[] = []) {
  const nome = (c: string) => nomeDe(dados.ativos[c]);
  return [
    `Hoje é ${diaBr(hoje())}. Período: ${dias(r, semana)}.`, `Patrimônio: ${reais(total)}`, `Resultado dos preços no período: ${reais(r.lucro)}`,
    faltam.length ? falta(faltam.map(nome)) : `Rentabilidade da carteira no período, com os proventos: ${porcento(r.rendeu, 2)}`, ...r.indices.map((i) => `${INDICES[i.codigo]} no período: ${porcento(i.muda, 2)}`),
    "Resultado por investimento, do que mais mexeu para o que menos mexeu:", ...(r.porPapel.length ? corta(r.porPapel.map((m) => `- ${nome(m.codigo)}: preço ${porcento(m.muda, 2)}, ${reais(m.lucro)} na carteira`), 15) : ["- nenhum preço novo"]),
    "Proventos que caíram no período:", ...(r.recebidos.length ? corta(r.recebidos.map((p) => `- ${nome(p.codigo)}: ${reais(p.total)}`), 15) : ["- nenhum"]),
    "Proventos anunciados, a receber:", ...(virao.length ? corta(virao.map((p) => `- ${nome(p.codigo)}: ${reais(p.total)}${p.pagamento ? ` em ${diaBr(p.pagamento)}` : ", sem data"}`), 10) : ["- nenhum"]),
    noticias && "Manchetes recentes que citam os ativos dela:", ...(!noticias ? [] : noticias.length ? noticias.slice(0, 8).map((n) => `- "${n.titulo}" (${n.fonte}), cita ${n.meus.map(nomeDe).join(" e ")}`) : ["- nenhuma"]),
  ].filter(Boolean).join("\n");
}

type Tudo = { dados: Dados; historico?: Historico; pontos?: Ponto[]; juros: Cotacao[]; inflacao?: number; nota?: ReturnType<typeof score>; noticias: NonNullable<Parameters<typeof doPeriodo>[5]> };
/** A carteira inteira, para a conversa. Junta as carteiras de verdade; as virtuais ficam de fora. */
export function daCarteira({ dados, historico, pontos, juros, inflacao, nota, noticias }: Tudo) {
  const dia = hoje(), carteiras = dados.carteiras.filter((k) => !k.simulada), contas = carteiras.map((k) => avalia(k.movimentacoes, dados.ativos)), itens = contas.flatMap((k) => k.itens), de = (c: string) => juros.find((j) => j.codigo === c);
  const [total, lucro, custo, caixa] = (["total", "lucro", "custo", "caixa"] as const).map((q) => contas.reduce((s, k) => s + k[q], 0)), cdi = de("CDI")?.valor, dolar = de("USD");
  const economia = [
    de("SELIC") && `Selic: ${taxa(de("SELIC")!.valor)} ao ano`, cdi !== undefined && `CDI: ${taxa(((1 + cdi / 100) ** 252 - 1) * 100)} ao ano`, inflacao !== undefined && `IPCA em 12 meses: ${taxa(inflacao)}`,
    dolar && `Dólar: ${preco(dolar.valor)} em ${diaBr(dolar.data)}`,
  ];
  if (!itens.length && !carteiras.some((k) => k.movimentacoes.length)) return [`Hoje é ${diaBr(dia)}.`, "A pessoa ainda não registrou nenhum investimento no Beevest.", ...economia].filter(Boolean).join("\n");
  const juntos = [...Map.groupBy(itens, (i) => i.codigo).values()].map((l) => ({ ...l[0], valor: l.reduce((s, i) => s + i.valor, 0), custo: l.reduce((s, i) => s + i.custo, 0), quantidade: l.reduce((s, i) => s + i.quantidade, 0) })).sort((a, b) => b.valor - a.valor);
  const classes = [...Map.groupBy(itens, (i) => i.ativo.tipo)].map(([tipo, l]) => ({ tipo, valor: l.reduce((s, i) => s + i.valor, 0) })).concat(caixa > 0.005 ? [{ tipo: "caixa", valor: caixa }] : []).sort((a, b) => b.valor - a.valor);
  const movs = carteiras.map((k) => k.movimentacoes), proventos = historico ? recebimentos(movs, historico.proventos, dia).filter((r) => r.tipo !== "amortizacao") : [], doAno = proventos.filter((r) => r.recebido && (r.pagamento ?? r.com) > somaMeses(dia, -12)), virao = proventos.filter((r) => !r.recebido);
  const faltam = historico ? [...new Set(movs.flatMap((l) => faltaRegistrar(l, historico).map((e) => e.codigo)))] : [];
  const rentabilidade = !historico || !pontos || pontos.length < 2 || faltam.length ? [] : ([[1, "1 mês"], [6, "6 meses"], [12, "12 meses"], [0, "desde o começo"]] as const).flatMap(([meses, nome]) => {
    const desde = meses ? somaMeses(dia, -meses) : "", i = Math.max(0, pontos.findLastIndex((p) => p.data <= desde));
    if (meses && pontos[0].data > desde) return []; // a carteira é mais nova que o período
    const janela = pontos.slice(i), datas = janela.map((p) => p.data), base = i || meses ? janela[0].cota : 1;
    return [`- ${nome}: carteira ${porcento(janela.at(-1)!.cota / base - 1)}${(Object.keys(INDICES) as (keyof typeof INDICES)[]).filter((c) => c !== "IPCA" && historico.series[c]).map((c) => `, ${INDICES[c]} ${porcento(acumula(c, historico.series, datas).at(-1)! - 1)}`).join("")}`];
  });
  const titulos = carteiras.flatMap((k) => k.titulos.filter((t) => !t.fim)), ultimo = ultimoPregao(itens), pregao = historico && ultimo ? noPregao(movs, historico, ultimo) : [];
  return [
    `Hoje é ${diaBr(dia)}.`, `Patrimônio: ${reais(total)}`, `Custo do que está investido: ${reais(custo)}`, faltam.length ? falta(faltam.map((c) => nomeDe(dados.ativos[c]))) : `Lucro ou prejuízo do que está investido, sem proventos: ${reais(lucro)}${custo > 0 ? ` (${porcento(lucro / custo)})` : ""}`,
    "Divisão por tipo:", ...classes.map((c) => `- ${CLASSES[c.tipo]}: ${reais(c.valor)}, ${cem(c.valor / total)}`),
    "Investimentos, do maior para o menor:", ...corta(juntos.map((i) => `- ${nomeDe(i.ativo)} (${CLASSES[i.ativo.tipo]}): ${reais(i.valor)}, ${cem(i.valor / total)} do total${i.ativo.tipo === "rendafixa" ? "" : `, ${quantos(i.quantidade)} a ${preco(i.ativo.valor)} cada, preço médio ${preco(i.custo / i.quantidade)}`}${faltam.includes(i.codigo) ? "" : `, resultado ${reais(i.valor - i.custo)}${i.custo > 0 ? ` (${porcento(i.valor / i.custo - 1)})` : ""}`}`)),
    rentabilidade.length > 0 && "Rentabilidade, com os proventos e sem o efeito dos aportes:", ...rentabilidade,
    pregao.length > 0 && `No pregão de ${diaBr(ultimo)}: ${reais(pregao.reduce((s, m) => s + m.lucro, 0))}`, ...pregao.slice(0, 5).map((m) => `- ${nomeDe(dados.ativos[m.codigo])}: ${porcento(m.muda, 2)}, ${reais(m.lucro)}`),
    historico && `Proventos recebidos em 12 meses: ${reais(doAno.reduce((s, r) => s + r.total, 0))}`, ...[...Map.groupBy(doAno, (r) => r.codigo)].map(([c, l]) => [c, l.reduce((s, r) => s + r.total, 0)] as const).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c, v]) => `- ${nomeDe(dados.ativos[c])}: ${reais(v)}`),
    virao.length > 0 && `Proventos anunciados, a receber: ${reais(virao.reduce((s, r) => s + r.total, 0))}`,
    titulos.length > 0 && "Títulos de renda fixa:", ...corta(titulos.map((t) => `- ${t.nome} (${TITULOS[t.tipo]}, ${RENDE[t.indice]}, taxa ${taxa(t.taxa)}): vence em ${diaBr(t.vencimento)}, ${t.diaria ? "com" : "sem"} resgate a qualquer dia`), 15),
    ...(nota ? [`Score da carteira: ${nota.nota} de 100 (${faixaDaNota(nota.nota)}). Diversificação ${nota.notas.diversificacao}, concentração ${nota.notas.concentracao}, liquidez ${nota.notas.liquidez}; em cada uma, 100 é o melhor.`, nota.sozinhos[0] && `Maior posição em um só emissor ou empresa: ${nomeDe(dados.ativos[nota.sozinhos[0].nome])}, ${cem(nota.maior)} do total. Vira dinheiro em poucos dias: ${cem(nota.rapido)} do total.`] : []),
    ...economia, noticias.length > 0 && "Manchetes recentes que citam os ativos dela:", ...noticias.slice(0, 6).map((n) => `- "${n.titulo}" (${n.fonte})`),
  ].filter(Boolean).join("\n");
}

/** Preço, indicadores e resultado de um ativo. */
export function doAtivo(a: Cotacao, historico: Historico, setor: string | null | undefined, balancos: Balanco[]) {
  const i = indicadores(a, balancos, historico), dia = a.data, precos = ajustados(a.codigo, historico);
  const rendeu = ([[1, "1 mês"], [12, "12 meses"], [60, "5 anos"]] as const).flatMap(([meses, nome]) => {
    const desde = somaMeses(dia, -meses), serie = retorno(a.codigo, historico, desde);
    return serie.length > 1 && precos[0]?.[0] <= soma(desde, 7) && !saltoSemAviso(a.tipo, precos.filter(([d]) => d >= desde)) ? [`- ${nome}: ${porcento(serie.at(-1)![1] / serie[0][1] - 1)}`] : [];
  });
  const linhas: [string, number | null, (v: number) => string][] = [
    ["P/L", i.pl, numero], ["P/VP", i.pvp, numero], ["Dividend yield de 12 meses", i.dy, (v) => taxa(v * 100)], ["Proventos por papel em 12 meses", a.tipo === "acao" || /^fi/.test(a.tipo) ? i.pago : null, preco], ["ROE", i.roe, (v) => taxa(v * 100)], ["Margem líquida", i.margem, (v) => taxa(v * 100)],
    ["Receita em 12 meses, mudança em um ano", i.cresceReceita, (v) => porcento(v)], ["Lucro em 12 meses, mudança em um ano", i.cresceLucro, (v) => porcento(v)], ["Lucro por ação", i.lpa, preco], ["Valor patrimonial por papel", i.vpa, preco], ["Menor preço em 12 meses", i.minimo, preco], ["Maior preço em 12 meses", i.maximo, preco],
  ];
  return [
    `ATIVO ${a.codigo}: ${a.nome}, ${CLASSES[a.tipo] ?? a.tipo}${setor ? `, setor ${setor}` : ""}`, `Preço: ${preco(a.valor)} no fechamento de ${diaBr(dia)}${a.dia !== null ? ` (${porcento(a.dia, 2)} no dia)` : ""}`, a.taxa !== null && `Taxa: ${taxaDe(a.nome, a.taxa)}`, a.vencimento && `Vence em ${diaBr(a.vencimento)}`,
    rendeu.length > 0 && (pagaPorFora(a) ? "Mudança do preço, sem contar o que ele paga pelo caminho, que não está nos dados:" : "Rendimento com os proventos reinvestidos:"), ...rendeu, ...linhas.flatMap(([nome, v, escreve]) => (v === null || !Number.isFinite(v) ? [] : [`${nome}: ${escreve(v)}`])),
    i.em && `Dados da empresa ou do fundo de ${diaBr(i.em)}`, balancos.length > 0 && "Lucro por ano:", ...porAno(balancos).slice(-5).flatMap((b) => (b.lucro == null ? [] : [`- ${b.nome}: ${curto(b.lucro)}`])),
  ].filter(Boolean).join("\n");
}
const curto = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 }).format(v);

export async function buscaAtivos(codigos: string[]) {
  if (!codigos.length) return "";
  const lista = encodeURIComponent(codigos.join("|")), [cotacoes, historico, fundos] = await Promise.all([leJson<Cotacao[]>(`/api/mercado/cotacoes?codigos=${lista}`)(), buscaHistorico(codigos.flatMap((c) => [c, `${c} patrimonio`]), Number(hoje().slice(0, 4)) - 6), leJson<Fundamentos>(`/api/mercado/fundamentos?codigos=${lista}`)()]);
  return cotacoes.filter((a) => CLASSES[a.tipo]).map((a) => doAtivo(a, historico, fundos[a.codigo]?.setor, fundos[a.codigo]?.balancos ?? [])).join("\n\n");
}

/** Os ativos de que a pergunta fala, pelo código ou pelo nome da empresa, no máximo três. De cada empresa, o papel mais negociado. */
export async function citados(pergunta: string, dela: Cotacao[] = []) {
  const codigos = [...new Set(pergunta.toUpperCase().match(/\b[A-Z](?=\d*[A-Z])[A-Z0-9]{3}\d{1,2}\b/g) ?? [])];
  // Quem pergunta escreve "petrobras": com a primeira letra maiúscula, o nome passa a valer, menos os que também são palavras comuns.
  const comNome = pergunta.replace(/(?<!\p{L})(?!d[aeo]s?(?!\p{L}))\p{Ll}/gu, (l) => l.toUpperCase()), palavra = /^(VALE|AZUL|RAIL|VIVT|NATU|TIMS|BRAV|PRIO)/, vale = (a: Cotacao) => cita(pergunta, a) || (!palavra.test(a.codigo) && a.tipo !== "cripto" && cita(comNome, a)) || (a.tipo === "cripto" && (cita(comNome, a) || (/^(BTC|ETH|XRP|BNB|DOGE|LTC|USDT|USDC)$/.test(a.codigo) && new RegExp(`\\b${a.codigo}\\b`, "i").test(pergunta))));
  if (codigos.length < 3 && /\p{L}{3}/u.test(pergunta)) {
    const mercado = [...dela, ...(await Promise.all(["acao", "cripto"].map((t) => leJson<Cotacao[]>(`/api/mercado/cotacoes?tipo=${t}`)()))).flat()].sort((a, b) => (b.volume ?? 0) - (a.volume ?? 0)), raizes = new Set(codigos.map((c) => c.slice(0, 4)));
    for (const a of mercado) { const raiz = a.tipo === "acao" ? a.codigo.slice(0, 4) : a.codigo; if (codigos.length < 3 && a.tipo !== "tesouro" && !raizes.has(raiz) && vale(a)) { raizes.add(raiz); codigos.push(a.codigo); } }
  }
  return codigos.slice(0, 3);
}
