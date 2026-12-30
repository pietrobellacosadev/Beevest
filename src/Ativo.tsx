import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { diaBr, hoje } from "../motor/carteira.ts";
import type { Historico, Provento } from "../motor/evolucao.ts";
import { ajustados, type Balanco, indicadores, type Indicadores, porAno, retorno, saltoSemAviso } from "../motor/indicadores.ts";
import { leJson, useBusca, useHistorico } from "./busca.ts";
import { type Cotacao, useEstas } from "./Cotacoes.tsx";
import { Estrela, favoritos } from "./favoritos.tsx";
import { type Cores, dica, Grafico, noTempo, quadro } from "./Grafico.tsx";
import { Espera, Fichas, Pagina, Painel } from "./Pagina.tsx";
import { amostra, desdeQuando, PERIODOS, type Periodo } from "./Resultados.tsx";
import { CLASSES } from "./Resumo.tsx";
import { ContaCurta, Icone, MostraMais, Muda, numero, POR_VEZ, preco, tamanho, taxa, taxaDe } from "./ui.tsx";

export type Fundamentos = Record<string, { setor: string | null; balancos: Balanco[] }>;
export const useFundamentos = (codigos: string[]) => { const lista = [...codigos].sort().join("|"); return useBusca<Fundamentos>(lista && `fundamentos ${lista}`, leJson(`/api/mercado/fundamentos?codigos=${encodeURIComponent(lista)}`)); };
/** O histórico de alguns ativos com o que os FIIs informam todo mês. */
export const useHistoricoDe = (codigos: string[]) => useHistorico(codigos.flatMap((c) => [c, `${c} patrimonio`]), 0);

const porCento = (v: number) => taxa(v * 100);
/** Cada indicador: a chave, o nome, o que ele diz e como se escreve. */
export const INDICADORES: [chave: keyof Indicadores, nome: string, ajuda: string, escreve: (v: number) => React.ReactNode][] = [
  ["pl", "P/L", "Quantos anos do lucro de agora pagariam o preço. Negativo quando houve prejuízo.", numero],
  ["pvp", "P/VP", "O preço comparado ao patrimônio que cabe a cada papel. Em 1, os dois são iguais.", numero],
  ["dy", "Dividend yield", "Os proventos dos últimos 12 meses sobre o preço atual, antes do imposto.", porCento],
  ["roe", "ROE", "O lucro em relação ao patrimônio dos sócios.", porCento],
  ["margem", "Margem líquida", "Quanto da receita sobra como lucro.", porCento],
  ["cresceReceita", "Receita em 12 meses", "Quanto a receita mudou em um ano.", (v) => <Muda v={v} />],
  ["cresceLucro", "Lucro em 12 meses", "Quanto o lucro mudou em um ano.", (v) => <Muda v={v} />],
  ["lpa", "Lucro por ação", "O lucro de 12 meses dividido pelas ações.", preco],
  ["vpa", "Valor patrimonial", "O patrimônio que cabe a cada papel.", preco],
  ["mercado", "Valor de mercado", "Quanto custaria a empresa inteira por este preço.", (v) => <ContaCurta valor={v} />],
];

export function Ativo() {
  const codigo = useParams()["*"]!, { dados, erro, refaz, velho } = useEstas([codigo]), a = velho ? undefined : dados?.find((x) => CLASSES[x.tipo]);
  if (!a) return <Pagina titulo="Análise de ativos" area="/mercado"><section className="painel xl:col-span-3">{dados && !velho ? <p>Este ativo não está na lista do Beevest. <Link to="/mercado/ativo" className="font-semibold text-destaque underline underline-offset-4">Procurar outro</Link></p> : <Espera erro={erro} refaz={refaz} />}</section></Pagina>;
  return <Dentro key={codigo} a={a} />;
}

function Dentro({ a }: { a: Cotacao }) {
  const { codigo, tipo } = a, lista = useMemo(() => [codigo], [codigo]), historico = useHistoricoDe(lista), fundos = useFundamentos(tipo === "acao" ? lista : []);
  const meus = favoritos.use(), nome = tipo === "tesouro" ? a.nome : codigo;
  useEffect(() => { document.title = `${nome} · Beevest`; }, [nome]);
  const setor = fundos.dados?.[codigo]?.setor, balancos = fundos.dados?.[codigo]?.balancos ?? [];
  const pronto = historico.dados && (tipo !== "acao" || fundos.dados), i = pronto ? indicadores(a, balancos, historico.dados!) : undefined, erro = historico.erro || fundos.erro, refaz = () => { historico.refaz(); fundos.refaz(); };
  const proventos = historico.dados?.proventos ?? [];
  return (
    <Pagina titulo={nome} area="/mercado" frase={`${tipo === "tesouro" ? "" : `${a.nome} · `}${CLASSES[tipo]}${setor ? ` · ${setor}` : ""}`} topo={
      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div><p className={`leading-tight font-bold tracking-tight tabular-nums ${tamanho(a.valor)}`}>{preco(a.valor)}</p><p className="mt-1">{a.dia !== null && <span className="placa"><Muda v={a.dia} /></span>} <span className="ml-1">{tipo === "tesouro" ? "Preço de venda" : "Fechamento"} de {diaBr(a.data)}</span></p></div>
        <div className="flex flex-wrap items-center gap-3"><span className="rounded-full bg-noite [&_.estrela]:text-branco [&_.estrela[aria-pressed=true]]:text-ambar"><Estrela codigo={codigo} meus={meus} /></span><Link to={`/mercado/comparar?ativos=${encodeURIComponent(codigo)}`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-noite px-5 font-semibold text-branco"><Icone nome="balanca" />Comparar</Link><Link to={`/mercado/alertas?ativo=${encodeURIComponent(codigo)}`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-noite px-5 font-semibold text-branco"><Icone nome="sino" />Criar alerta</Link></div>
      </div>}>
      {!historico.dados ? <section className="painel xl:col-span-3"><Espera erro={erro} refaz={refaz} /></section> : <>
        <div className="coluna xl:col-span-2">
          <Precos a={a} historico={historico.dados} />
          {balancos.length > 0 && <Empresa balancos={balancos} />}
          {proventos.length > 0 && <Proventos lista={proventos} />}
        </div>
        <div className="coluna">
          {tipo === "acao" || tipo === "fii" || tipo === "fiagro" ? (
            <Painel titulo="Indicadores">
              {!i ? <Espera erro={erro} refaz={refaz} /> : <>
                <dl className="linhas mt-2">
                  {INDICADORES.filter(([chave]) => i[chave] !== null).map(([chave, nome, ajuda, escreve]) => <div key={chave} className="flex-nowrap!"><dt><b>{nome}</b><small className="block text-[0.875rem] text-suave">{ajuda}</small></dt><dd className="shrink-0 text-right">{escreve(i[chave] as number)}</dd></div>)}
                </dl>
                <p className="mt-3 text-[0.9375rem] leading-snug text-suave">{i.em ? `${tipo === "acao" ? "Balanço" : "Informe mensal"} de ${diaBr(i.em)}, enviado à CVM.` : `Não há ${tipo === "acao" ? "balanço" : "informe"} recente na CVM para este papel.`}{tipo === "acao" && i.em && i.lpa === null && " Falta o número de ações para as contas por papel."}</p>
              </>}
            </Painel>
          ) : <Ficha a={a} historico={historico.dados} />}
        </div>
      </>}
    </Pagina>
  );
}

/** O que há para dizer de um ativo que não tem balanço. */
function Ficha({ a, historico }: { a: Cotacao; historico: Historico }) {
  const { minimo, maximo } = indicadores(a, [], historico);
  return (
    <Painel titulo="Sobre este ativo">
      <dl className="linhas mt-2">
        {a.vencimento && <div><dt>Vencimento</dt><dd>{diaBr(a.vencimento)}</dd></div>}
        {a.taxa !== null && <div><dt>Rende até o vencimento</dt><dd>{taxaDe(a.nome, a.taxa)}</dd></div>}
        {minimo !== null && <div><dt>Menor preço em 12 meses</dt><dd>{preco(minimo)}</dd></div>}
        {maximo !== null && <div><dt>Maior preço em 12 meses</dt><dd>{preco(maximo)}</dd></div>}
        {!!a.volume && <div><dt>Negociado no dia</dt><dd><ContaCurta valor={a.volume} /></dd></div>}
      </dl>
      {a.tipo === "bdr" && <p className="mt-3 text-[0.9375rem] leading-snug text-suave">BDR é um recibo de uma empresa de fora. O balanço dela não passa pela CVM, e por isso não aparece aqui.</p>}
    </Painel>
  );
}

function Precos({ a, historico }: { a: Cotacao; historico: Historico }) {
  const [periodo, setPeriodo] = useState<Periodo>("12"), pontos = useMemo(() => ajustados(a.codigo, historico), [a, historico]);
  const desde = desdeQuando(+periodo), serie = useMemo(() => pontos.slice(Math.max(0, pontos.findLastIndex(([d]) => d <= desde))), [pontos, desde]), total = useMemo(() => retorno(a.codigo, historico, desde).at(-1)?.[1] ?? 1, [a, historico, desde]);
  const opcao = useCallback((cor: Cores) => ({
    ...noTempo(cor, serie.map(([d]) => d), preco),
    tooltip: { trigger: "axis", ...quadro(cor), formatter: ([{ dataIndex: i }]: { dataIndex: number }[]) => dica({ titulo: diaBr(serie[i][0]), linhas: [{ cor: cor.ambar, nome: "Preço", valor: preco(serie[i][1]) }] }) },
    series: [{ type: "line", data: serie.map(([, v]) => v), showSymbol: false, color: cor.ambar, lineStyle: { width: 3 }, areaStyle: { color: cor.ambar, opacity: 0.12, origin: "start" } }],
  }), [serie]);
  const fichas = <Fichas nome="Período" valor={periodo} opcoes={PERIODOS} aoMudar={setPeriodo} />;
  if (serie.length < 2) return <Painel titulo="Preço" lado={pontos.length > 1 && fichas}><p className="mt-3 text-suave">{pontos.length > 1 ? `Sem negócios neste período. O último preço é de ${diaBr(a.data)}.` : "Ainda não há histórico para desenhar."}</p></Painel>;
  const muda = serie.at(-1)![1] / serie[0][1] - 1, salto = saltoSemAviso(a.tipo, serie);
  return (
    <Painel titulo="Preço" lado={fichas}>
      <p className="mt-3 text-lg font-semibold"><Muda v={muda} casas={1} /> no período{Math.abs(total - 1 - muda) > 0.0005 && <span className="font-normal">, ou <b><Muda v={total - 1} casas={1} /></b> com os proventos reinvestidos</span>}</p>
      <Grafico opcao={opcao} className="mt-2 h-72" resumo={`${a.codigo}: de ${preco(serie[0][1])} em ${diaBr(serie[0][0])} a ${preco(serie.at(-1)![1])} em ${diaBr(serie.at(-1)![0])}.`} tabela={{ colunas: ["Data", "Preço"], linhas: amostra(serie.map(([data]) => ({ data }))).map((i) => [diaBr(serie[i][0]), preco(serie[i][1])]) }} />
      {salto && <p className="mt-2 text-[0.9375rem] leading-snug"><Icone nome="alerta" className="mr-2 inline size-5 align-[-0.2em] text-destaque" />O salto de {diaBr(salto)} tem jeito de desdobramento ou grupamento. A B3 não lista os deste tipo de papel, e por isso a variação do período não vale.</p>}
      <Distribuiu codigos={[a.codigo]} historico={historico} desde={serie[0][0]} />
      {historico.eventos.some((e) => e.fator !== 1) && <p className="mt-2 text-[0.9375rem] leading-snug text-suave">Os preços antigos já descontam os desdobramentos e grupamentos.</p>}
    </Painel>
  );
}

const CURTO = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
function Empresa({ balancos }: { balancos: Balanco[] }) {
  const [qual, setQual] = useState<"lucro" | "receita">("lucro"), anos = useMemo(() => porAno(balancos).filter((x) => x[qual] !== null), [balancos, qual]), nome = qual === "lucro" ? "Lucro" : "Receita";
  const escreve = (v: number) => `R$ ${CURTO.format(v)}`;
  const opcao = useCallback((cor: Cores) => ({
    animationDuration: 600, grid: { left: 4, right: 4, top: 28, bottom: 4, containLabel: true },
    xAxis: { type: "category", data: anos.map((x) => x.nome), axisLine: { lineStyle: { color: cor.linha } }, axisTick: { show: false }, axisLabel: { color: cor.suave, fontSize: 13 } },
    yAxis: { type: "value", splitNumber: 4, splitLine: { lineStyle: { color: cor.linha, opacity: 0.6 } }, axisLabel: { color: cor.suave, fontSize: 13, formatter: (v: number) => CURTO.format(v) } },
    tooltip: { trigger: "axis", ...quadro(cor), axisPointer: { type: "none" }, formatter: ([{ dataIndex: i }]: { dataIndex: number }[]) => dica({ titulo: anos[i].nome, linhas: [{ cor: anos[i][qual]! < 0 ? cor.perda : cor.ambar, nome, valor: escreve(anos[i][qual]!) }] }) },
    series: [{ type: "bar", barMaxWidth: 44, data: anos.map((x) => ({ value: x[qual], itemStyle: { color: x[qual]! < 0 ? cor.perda : cor.ambar, borderRadius: x[qual]! < 0 ? [0, 0, 4, 4] : [4, 4, 0, 0] } })) }],
  }), [anos, qual, nome]);
  return (
    <Painel titulo="Resultado da empresa" lado={<Fichas nome="O que mostrar" valor={qual} opcoes={[["lucro", "Lucro"], ["receita", "Receita"]]} aoMudar={setQual} />}>
      {anos.length ? <Grafico opcao={opcao} className="mt-3 h-64" resumo={`${nome} por ano: ${anos.map((x) => `${x.nome}, ${escreve(x[qual]!)}`).join("; ")}.`} tabela={{ colunas: ["Ano", nome], linhas: anos.toReversed().map((x) => [x.nome, escreve(x[qual]!)]) }} /> : <p className="mt-3 text-suave">A empresa não informou a {nome.toLowerCase()} na CVM.</p>}
    </Painel>
  );
}

/** Quando a empresa entrega papéis de outra classe ou de outra empresa, o preço cai sem que a pessoa perca, e a conta não tem como somar o que ela recebeu. */
export function Distribuiu({ codigos, historico, desde }: { codigos: string[]; historico: Historico; desde: string }) {
  const deles = historico.eventos.filter((e) => e.tipo === "distribuicao" && codigos.includes(e.codigo) && e.data >= desde);
  return deles.length > 0 && <p className="mt-2 text-[0.9375rem] leading-snug"><Icone nome="alerta" className="mr-2 inline size-5 align-[-0.2em] text-destaque" />{[...new Set(deles.map((e) => `Em ${diaBr(e.data)}, quem tinha ${e.codigo} também recebeu ações de outro código.`))].join(" ")} Elas ficam de fora deste rendimento.</p>;
}

/** Há provento de um centésimo de centavo. */
const porPapel = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
const NOMES: Record<string, string> = { dividendo: "Dividendo", jcp: "Juros sobre capital próprio", rendimento: "Rendimento", amortizacao: "Devolução de capital" };
function Proventos({ lista }: { lista: Provento[] }) {
  const [quantos, setQuantos] = useState(POR_VEZ), ordenada = lista.toSorted((a, b) => b.com.localeCompare(a.com)), dia = hoje();
  return (
    <Painel titulo="Proventos por papel">
      <ul className="mt-2 divide-y divide-linha">
        {ordenada.slice(0, quantos).map((p, i) => (
          <li key={i} className="flex justify-between gap-3 py-2.5 leading-snug"><div><p className="font-semibold">{NOMES[p.tipo]}</p><p className="text-[0.9375rem] text-suave">{p.com >= dia ? "Para quem tiver" : "Para quem tinha"} em {diaBr(p.com)}{p.pagamento && `, ${p.pagamento > dia ? "cai" : "caiu"} em ${diaBr(p.pagamento)}`}</p></div><b className="shrink-0 tabular-nums">{porPapel(p.valor)}</b></li>
        ))}
      </ul>
      <MostraMais vistos={quantos} total={lista.length} ao={setQuantos} />
    </Painel>
  );
}
