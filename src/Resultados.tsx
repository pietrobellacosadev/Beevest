import { Lista } from "./campos.tsx";
import { useCallback, useMemo, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { avalia, diaBr, hoje, nomeDe } from "../motor/carteira.ts";
import { acumula, faltaRegistrar, type Historico, type Ponto, porMes, recebimentos, somaMeses } from "../motor/evolucao.ts";
import { INDICES, useEvolucao } from "./busca.ts";
import type { Carteira, Dados } from "./carteiras.ts";
import { ComCarteiras } from "./Carteiras.tsx";
import { type Cores, dica, Grafico, noTempo, quadro, Tabela } from "./Grafico.tsx";
import { TelaVazia } from "./Inicio.tsx";
import { Espera, Fichas, Pagina, Painel } from "./Pagina.tsx";
import { CLASSES } from "./Resumo.tsx";
import { DeQuinze, Dinheiro, Icone, porcento, Resultado, useReais } from "./ui.tsx";

export const PERIODOS = [["1", "1 mês"], ["6", "6 meses"], ["12", "1 ano"], ["60", "5 anos"], ["0", "Tudo"]] as const;
export type Periodo = (typeof PERIODOS)[number][0];
/** O dia em que o período começa. Em "Tudo", vazio, que vem antes de qualquer data. */
export const desdeQuando = (meses: number) => (meses ? somaMeses(hoje(), -meses) : "");
/** Os pontos do período e a cota de antes dele, de onde a rentabilidade parte. */
export function corta(pontos: Ponto[], meses: number) {
  const desde = desdeQuando(meses), i = Math.max(0, pontos.findLastIndex((p) => p.data <= desde));
  return { pontos: pontos.slice(i), base: i ? pontos[i].cota : 1 };
}

/** As páginas de resultado somam as carteiras de verdade ou mostram uma só. A escolha fica no endereço. */
export function useEscolha({ carteiras }: Dados) {
  const [busca, setBusca] = useSearchParams(), pedida = busca.get("carteira") ?? "", comMovs = carteiras.filter((k) => k.movimentacoes.length);
  // Quem só tem movimentações na virtual vê ela, e não uma soma vazia das de verdade.
  const qual = !pedida && comMovs.every((k) => k.simulada) ? String(comMovs[0]?.id ?? "") : pedida;
  const escolhidas = useMemo(() => { const uma = carteiras.filter((k) => String(k.id) === qual); return uma.length ? uma : carteiras.filter((k) => !k.simulada); }, [carteiras, qual]);
  const seletor = carteiras.length > 1 && (
    <Lista nome="Carteira" className="pilula" valor={carteiras.some((k) => String(k.id) === qual) ? qual : ""} ao={(v) => setBusca(v ? { carteira: v } : {}, { replace: true })}
      itens={[{ value: "", label: "Todas as de verdade" }, ...carteiras.map((k) => ({ value: String(k.id), label: k.nome + (k.simulada ? " (virtual)" : "") }))]} />
  );
  return { escolhidas, seletor };
}

export const Resultados = () => <ComCarteiras fora={<Navigate to="/carteira" replace />}>{(dados) => <Dentro {...dados} />}</ComCarteiras>;

export const semNada = (titulo: string) => <TelaVazia titulo={titulo}><p>Registre a primeira movimentação em uma carteira para ver os resultados aqui.</p></TelaVazia>;

function Dentro(dados: Dados) {
  const { escolhidas, seletor } = useEscolha(dados), [periodo, setPeriodo] = useState<Periodo>("12");
  const { pontos, historico, contas, erro, refaz } = useEvolucao(escolhidas);
  if (!dados.carteiras.some((k) => k.movimentacoes.length)) return semNada("Resultados");
  return (
    <Pagina titulo="Resultados" area="/carteira" topo={<div className="mt-4 flex flex-wrap items-center gap-3">{seletor}<Fichas nome="Período" valor={periodo} opcoes={PERIODOS} aoMudar={setPeriodo} /></div>}>
      {!pontos?.length || !historico ? <section className="painel xl:col-span-3">{pontos ? <p>Esta carteira ainda não tem movimentações.</p> : <Espera erro={erro} refaz={refaz} />}</section> : <>
        <FaltaRegistrar escolhidas={escolhidas} historico={historico} />
        <div className="coluna xl:col-span-2">
          <Rentabilidade {...corta(pontos, +periodo)} series={historico.series} />
          <Patrimonio pontos={corta(pontos, +periodo).pontos} />
          <PorAtivo carteiras={escolhidas} dados={dados} proventos={recebimentos(contas, historico.proventos, hoje())} />
        </div>
        <div className="coluna">
          <Divisao carteiras={escolhidas} ativos={dados.ativos} />
          <Origem carteiras={escolhidas} dados={dados} proventos={recebimentos(contas, historico.proventos, hoje())} />
        </div>
        <MesAMes pontos={pontos} />
      </>}
    </Pagina>
  );
}

/** O traço de cada linha: a cor ajuda, mas quem diferencia é o desenho e o nome. */
const TRACO = { carteira: { width: 3, type: "solid" }, CDI: { width: 2, type: "solid" }, IBOV: { width: 2, type: [8, 5] }, IPCA: { width: 2, type: [2, 4] } } as const;
const corDe = (qual: keyof typeof TRACO, cor: Cores) => (qual === "carteira" ? cor.ambar : qual === "IBOV" ? cor.tinta : cor.suave);

function Rentabilidade({ pontos, base, series }: { pontos: Ponto[]; base: number; series: Parameters<typeof acumula>[1] }) {
  const linhas = useMemo(() => {
    const datas = pontos.map((p) => p.data);
    return [{ qual: "carteira" as const, nome: "Sua carteira", valores: pontos.map((p) => p.cota / base) }, ...(Object.keys(INDICES) as (keyof typeof INDICES)[]).filter((i) => series[i]).map((qual) => ({ qual, nome: INDICES[qual], valores: acumula(qual, series, datas) }))];
  }, [pontos, base, series]);
  const opcao = useCallback((cor: Cores) => ({
    ...noTempo(cor, pontos.map((p) => p.data), (v) => porcento(v, 0)),
    tooltip: { trigger: "axis", ...quadro(cor), formatter: ([{ dataIndex: i }]: { dataIndex: number }[]) => dica({ titulo: diaBr(pontos[i].data), linhas: linhas.map((l) => ({ cor: corDe(l.qual, cor), nome: l.nome, valor: porcento(l.valores[i] - 1) })) }) },
    series: linhas.map((l) => ({ type: "line", name: l.nome, data: l.valores.map((v) => v - 1), showSymbol: false, z: l.qual === "carteira" ? 3 : 2, color: corDe(l.qual, cor), lineStyle: TRACO[l.qual] })).reverse(),
  }), [pontos, linhas]);
  const fins = linhas.map((l) => [l.nome, porcento(l.valores.at(-1)! - 1)]);
  return (
    <Painel titulo="Rentabilidade">
      <ul className="legenda mt-3">
        {linhas.map((l) => {
          const v = l.valores.at(-1)! - 1;
          return <li key={l.qual} className={l.qual === "carteira" ? "principal" : ""}><Traco qual={l.qual} />{l.nome}<b className={l.qual === "carteira" ? (v > 0.0005 ? "text-ganho" : v < -0.0005 ? "text-perda" : "") : ""}>{porcento(v)}</b></li>;
        })}
      </ul>
      <Grafico opcao={opcao} className="mt-2 h-72" resumo={`Rentabilidade de ${diaBr(pontos[0].data)} a ${diaBr(pontos.at(-1)!.data)}: ${fins.map((f) => f.join(" ")).join(", ")}.`}
        tabela={{ colunas: ["Data", ...linhas.map((l) => l.nome)], linhas: amostra(pontos).map((i) => [diaBr(pontos[i].data), ...linhas.map((l) => porcento(l.valores[i] - 1))]) }} />
      <p className="mt-2 text-[0.9375rem] leading-snug text-suave">Conta os preços e os proventos. Aportes e resgates não mudam a rentabilidade.</p>
    </Painel>
  );
}
const Traco = ({ qual }: { qual: keyof typeof TRACO }) => <svg viewBox="0 0 24 4" aria-hidden className={`w-6 shrink-0 ${qual === "carteira" ? "text-ambar" : qual === "IBOV" ? "text-tinta" : "text-suave"}`}><path d="M1 2h22" stroke="currentColor" strokeWidth={TRACO[qual].width} strokeDasharray={Array.isArray(TRACO[qual].type) ? (TRACO[qual].type as readonly number[]).join(" ") : undefined} strokeLinecap="round" /></svg>;
/** Para a tabela: o último dia de cada mês ou, em períodos curtos, todos. */
export const amostra = (pontos: { data: string }[]) => pontos.flatMap((p, i) => (pontos.length < 45 || p.data.slice(0, 7) !== pontos[i + 1]?.data.slice(0, 7) ? [i] : [])).reverse();

function Patrimonio({ pontos }: { pontos: Ponto[] }) {
  const reais = useReais(), fim = pontos.at(-1)!;
  const opcao = useCallback((cor: Cores) => ({
    ...noTempo(cor, pontos.map((p) => p.data), (v) => reais(v, true)),
    tooltip: { trigger: "axis", ...quadro(cor), formatter: ([{ dataIndex: i }]: { dataIndex: number }[]) => dica({ titulo: diaBr(pontos[i].data), linhas: [{ cor: cor.ambar, nome: "Patrimônio", valor: reais(pontos[i].valor) }, { cor: cor.suave, nome: "Dinheiro aplicado", valor: reais(pontos[i].aplicado) }] }) },
    series: [
      { type: "line", name: "Dinheiro aplicado", step: "end", data: pontos.map((p) => p.aplicado), showSymbol: false, color: cor.suave, lineStyle: { width: 2, type: [8, 5] } },
      { type: "line", name: "Patrimônio", data: pontos.map((p) => p.valor), showSymbol: false, color: cor.ambar, lineStyle: { width: 3 }, areaStyle: { color: cor.ambar, opacity: 0.12, origin: "start" } },
    ],
  }), [pontos, reais]);
  return (
    <Painel titulo="Histórico patrimonial">
      <ul className="legenda mt-3"><li className="principal"><Traco qual="carteira" />Patrimônio<b><Dinheiro valor={fim.valor} /></b></li><li><svg viewBox="0 0 24 4" aria-hidden className="w-6 shrink-0 text-suave"><path d="M1 2h22" stroke="currentColor" strokeWidth={2} strokeDasharray="8 5" /></svg>Dinheiro aplicado<b><Dinheiro valor={fim.aplicado} /></b></li></ul>
      <Grafico opcao={opcao} className="mt-2 h-72" resumo={`Patrimônio de ${reais(pontos[0].valor)} em ${diaBr(pontos[0].data)} a ${reais(fim.valor)} em ${diaBr(fim.data)}.`}
        tabela={{ colunas: ["Data", "Patrimônio", "Aplicado"], linhas: amostra(pontos).map((i) => [diaBr(pontos[i].data), reais(pontos[i].valor), reais(pontos[i].aplicado)]) }} />
      <p className="mt-2 text-[0.9375rem] leading-snug text-suave">O dinheiro aplicado é o que veio de fora menos o que você resgatou.</p>
    </Painel>
  );
}

function Divisao({ carteiras, ativos }: { carteiras: Carteira[]; ativos: Dados["ativos"] }) {
  const contas = carteiras.map((k) => avalia(k.movimentacoes, ativos)), total = contas.reduce((s, k) => s + k.total, 0);
  const classes = [...Map.groupBy([...contas.flatMap((k) => k.itens).map((i) => ({ tipo: i.ativo.tipo, valor: i.valor })), { tipo: "caixa", valor: contas.reduce((s, k) => s + k.caixa, 0) }], (i) => i.tipo)]
    .map(([tipo, lista]) => ({ tipo, valor: lista.reduce((s, i) => s + i.valor, 0) })).filter((c) => c.valor > 0.005).sort((a, b) => b.valor - a.valor);
  return (
    <Painel titulo="Como está dividido">
      {!classes.length && <p className="mt-2 text-suave">Nada na carteira agora.</p>}
      <ul className="mt-3 grid gap-3">
        {classes.map((c) => (
          <li key={c.tipo}>
            <div className="flex flex-wrap justify-between gap-x-3 leading-snug"><span className="min-w-0 flex-1 basis-28 font-semibold">{CLASSES[c.tipo]}</span><span className="ml-auto shrink-0"><Dinheiro curto valor={c.valor} /> <b className="inline-block w-12 text-right tabular-nums">{Math.round((c.valor / total) * 100)}%</b></span></div>
            <div aria-hidden className="mt-1 h-2 rounded-full bg-linha"><div className="h-full rounded-full bg-ambar" style={{ width: `${(c.valor / total) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </Painel>
  );
}

type Partes = { carteiras: Carteira[]; dados: Dados; proventos: ReturnType<typeof recebimentos> };
/** De cada ativo, o ganho do que ainda está na carteira, o do que já foi vendido e os proventos que já caíram. */
function ganhos({ carteiras, dados, proventos }: Partes) {
  const porAtivo = new Map<string, { codigo: string; aberto: number; vendas: number; proventos: number; pago: number }>();
  const de = (codigo: string) => porAtivo.get(codigo) ?? porAtivo.set(codigo, { codigo, aberto: 0, vendas: 0, proventos: 0, pago: 0 }).get(codigo)!;
  for (const k of carteiras) {
    const { itens, vendas } = avalia(k.movimentacoes, dados.ativos);
    for (const i of itens) { de(i.codigo).aberto += i.lucro; de(i.codigo).pago += i.custo; }
    for (const [codigo, lucro] of vendas) de(codigo).vendas += lucro;
  }
  for (const p of proventos) if (p.recebido) de(p.codigo).proventos += p.total;
  return [...porAtivo.values()].map((g) => ({ ...g, total: g.aberto + g.vendas + g.proventos })).sort((a, b) => b.total - a.total);
}

function Origem(partes: Partes) {
  const lista = ganhos(partes), soma = (qual: "aberto" | "vendas" | "proventos" | "total") => lista.reduce((s, g) => s + g[qual], 0);
  return (
    <Painel titulo="De onde veio o resultado">
      <dl className="linhas mt-3">
        <div><dt>Ainda na carteira</dt><dd><Resultado lucro={soma("aberto")} /></dd></div>
        <div><dt>Já vendidos</dt><dd><Resultado lucro={soma("vendas")} /></dd></div>
        <div><dt>Proventos recebidos</dt><dd><Resultado lucro={soma("proventos")} /></dd></div>
        <div className="total"><dt>Resultado</dt><dd><Resultado lucro={soma("total")} /></dd></div>
      </dl>
      <p className="mt-auto pt-4 text-[0.9375rem] leading-snug text-suave">Desde a primeira movimentação, antes do imposto, que só sai no resgate da renda fixa. Os proventos vêm da lista da B3: BDRs, ETFs e fundos fora dela não aparecem.</p>
    </Painel>
  );
}

function PorAtivo(partes: Partes) {
  const lista = ganhos(partes), maior = Math.max(...lista.map((g) => Math.abs(g.total)), 1);
  return (
    <Painel titulo="Por investimento">
      {!lista.length && <p className="mt-2 text-suave">Nenhum investimento ainda.</p>}
      <DeQuinze itens={lista} className="sm:grid sm:grid-cols-2 sm:gap-x-8">
        {(g) => (
          <li key={g.codigo} className="py-2">
            <div className="flex justify-between gap-3 leading-snug"><span className="min-w-0 font-semibold wrap-break-word">{nomeDe(partes.dados.ativos[g.codigo])}</span><Resultado lucro={g.total} /></div>
            <div aria-hidden className="mt-1 h-1.5 rounded-full bg-linha"><div className={`h-full rounded-full ${g.total < 0 ? "bg-perda" : "bg-ganho"}`} style={{ width: `${(Math.abs(g.total) / maior) * 100}%` }} /></div>
          </li>
        )}
      </DeQuinze>
    </Painel>
  );
}

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const MesAMes = ({ pontos }: { pontos: Ponto[] }) => (
  <Painel titulo="Mês a mês" className="xl:col-span-3">
    <Tabela className="mt-3" colunas={["Ano", ...MESES, "No ano"]} linhas={Object.entries(porMes(pontos)).reverse().map(([ano, meses]) => [ano, ...meses.map((v, i) => (v === undefined ? "" : <span key={i} className={`${Math.abs(v) < 0.0005 ? "" : v > 0 ? "text-ganho" : "text-perda"} ${i === 12 ? "font-bold" : ""}`}>{porcento(v)}</span>))])} />
  </Painel>
);

/** Avisa do desdobramento, do grupamento ou da bonificação que a pessoa ainda não registrou. */
export const FaltaRegistrar = ({ escolhidas, historico }: { escolhidas: Carteira[]; historico: Historico }) => escolhidas.map((k) => [k, faltaRegistrar(k.movimentacoes, historico)] as const).filter(([, faltam]) => faltam.length).map(([k, faltam]) => (
  <section key={k.id} className="painel xl:col-span-3">
    <p className="leading-snug"><Icone nome="alerta" className="mr-2 inline size-5 align-[-0.2em] text-destaque" />A bolsa mudou a quantidade de {[...new Set(faltam.map((e) => e.codigo))].join(", ")} e falta registrar isso em <Link to={`/carteira/${k.id}`} className="font-semibold text-destaque underline underline-offset-4">{k.nome}</Link>. Até lá, os resultados ficam errados.</p>
  </section>
));
