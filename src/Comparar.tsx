import { useCallback, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { diaBr } from "../motor/carteira.ts";
import { acumula, type Historico } from "../motor/evolucao.ts";
import { ajustados, indicadores, retorno, saltoSemAviso } from "../motor/indicadores.ts";
import { doAtivo } from "./areas.ts";
import { INDICADORES, useFundamentos } from "./Ativo.tsx";
import { INDICES, useHistorico } from "./busca.ts";
import { type Cotacao, useEstas } from "./Cotacoes.tsx";
import { type Cores, dica, Grafico, noTempo, quadro, Tabela } from "./Grafico.tsx";
import { EscolheAtivo } from "./Movimento.tsx";
import { Espera, Fichas, Pagina, Painel } from "./Pagina.tsx";
import { amostra, desdeQuando, PERIODOS, type Periodo } from "./Resultados.tsx";
import { Icone, Muda, porcento, preco } from "./ui.tsx";

const MAXIMO = 4;
/** A cor ajuda, mas quem diferencia cada linha é o desenho dela e o nome. */
const TRACOS = [["ambar", 3, undefined], ["tinta", 2, undefined], ["ambar", 3, [9, 6]], ["tinta", 2, [9, 6]], ["suave", 2, [2, 5]]] as const;
const REFERENCIAS = [...Object.entries(INDICES), ["", "Nada"]] as [string, string][];
const curto = (a: Pick<Cotacao, "tipo" | "nome" | "codigo">) => (a.tipo === "tesouro" ? a.nome.replace("Tesouro ", "") : a.codigo);

/** Até quatro investimentos lado a lado: quanto renderam e os indicadores. A escolha fica no endereço. */
export function Comparar() {
  const [busca, setBusca] = useSearchParams(), codigos = useMemo(() => [...new Set((busca.get("ativos") ?? "").split("|").filter(Boolean))].slice(0, MAXIMO), [busca]);
  const cotacoes = useEstas(codigos), historico = useHistorico(codigos.length ? [...codigos.flatMap((c) => [c, `${c} patrimonio`]), ...Object.keys(INDICES)] : [], 0), fundos = useFundamentos(codigos);
  const troca = (novos: string[]) => setBusca(novos.length ? { ativos: novos.join("|") } : {}, { replace: true });
  const pronto = cotacoes.dados && historico.dados && fundos.dados && !cotacoes.velho && !historico.velho && !fundos.velho;
  const lista = pronto ? codigos.flatMap((c) => cotacoes.dados!.find((a) => a.codigo === c) ?? []) : [], erro = cotacoes.erro || historico.erro || fundos.erro;
  return (
    <Pagina titulo="Comparador" area="/mercado" frase="Coloque até quatro investimentos lado a lado." topo={codigos.length > 0 && (
      <ul className="mt-4 flex flex-wrap gap-2">
        {codigos.map((c) => <li key={c}><button type="button" aria-label={`Tirar ${c}`} onClick={() => troca(codigos.filter((x) => x !== c))} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-noite pr-3 pl-5 font-semibold text-branco">{c}<Icone nome="mais" className="size-5 rotate-45" /></button></li>)}
      </ul>
    )}>
      {codigos.length < MAXIMO && <section className="painel xl:col-span-3"><EscolheAtivo key={codigos.join("|")} nome={codigos.length ? "Adicionar outro" : "O primeiro investimento"} aoMudar={(a) => a && troca([...codigos, a.codigo])} /></section>}
      {codigos.length > 0 && (!pronto ? <section className="painel xl:col-span-3"><Espera erro={erro} refaz={() => { cotacoes.refaz(); historico.refaz(); fundos.refaz(); }} /></section>
        : !lista.length ? <section className="painel xl:col-span-3"><p>Estes códigos não estão na lista do Beevest.</p></section> : <>
          <Rendimento lista={lista} historico={historico.dados!} />
          <Painel titulo="Indicadores" className="xl:col-span-3"><Quadro lista={lista} historico={historico.dados!} balancos={(c) => fundos.dados![c]?.balancos ?? []} /></Painel>
        </>)}
    </Pagina>
  );
}

function Rendimento({ lista, historico }: { lista: Cotacao[]; historico: Historico }) {
  const [periodo, setPeriodo] = useState<Periodo>("12"), [ref, setRef] = useState("CDI");
  const { linhas, datas, desde } = useMemo(() => {
    // Todos partem do mesmo dia: o primeiro em que o mais novo deles já tinha preço.
    const pedido = desdeQuando(+periodo), series = lista.map((a) => retorno(a.codigo, historico, pedido)), desde = series.reduce((d, s) => (s[0] && s[0][0] > d ? s[0][0] : d), pedido);
    const cortadas = lista.map((a) => retorno(a.codigo, historico, desde)), datas = [...new Set(cortadas.flatMap((s) => s.map(([d]) => d)))].filter((d) => d >= desde).sort();
    const linhas = lista.map((a, i) => { let j = 0; const s = cortadas[i]; return { nome: curto(a), traco: i, valores: datas.map((d) => { while (s[j + 1]?.[0] <= d) j++; return s[j]?.[1] ?? 1; }) }; });
    if (ref && historico.series[ref] && datas.length) linhas.push({ nome: INDICES[ref as keyof typeof INDICES], traco: MAXIMO, valores: acumula(ref, historico.series, datas) });
    return { linhas, datas, desde: pedido && desde > pedido && Date.parse(desde) - Date.parse(pedido) > 7 * 864e5 ? desde : "" };
  }, [lista, historico, periodo, ref]);
  const opcao = useCallback((cor: Cores) => ({
    ...noTempo(cor, datas, (v) => porcento(v, 0)),
    tooltip: { trigger: "axis", ...quadro(cor), formatter: ([{ dataIndex: i }]: { dataIndex: number }[]) => dica({ titulo: diaBr(datas[i]), linhas: linhas.map((l) => ({ cor: cor[TRACOS[l.traco][0]], nome: l.nome, valor: porcento(l.valores[i] - 1) })) }) },
    series: linhas.map((l) => ({ type: "line", name: l.nome, data: l.valores.map((v) => v - 1), showSymbol: false, sampling: "lttb", color: cor[TRACOS[l.traco][0]], lineStyle: { width: TRACOS[l.traco][1], type: TRACOS[l.traco][2] ?? "solid" } })),
  }), [linhas, datas]);
  const saltos = lista.filter((a) => saltoSemAviso(a.tipo, ajustados(a.codigo, historico).filter(([d]) => d >= datas[0])));
  return (
    <Painel titulo="Quanto rendeu" className="xl:col-span-3" lado={<Fichas nome="Período" valor={periodo} opcoes={PERIODOS} aoMudar={setPeriodo} />}>
      {datas.length < 2 ? <p className="mt-3 text-suave">Não há preços dos dois lados neste período.</p> : <>
        <ul className="legenda mt-3">
          {linhas.map((l) => <li key={l.nome}><svg viewBox="0 0 30 4" aria-hidden className={`w-7 shrink-0 ${{ ambar: "text-ambar", tinta: "text-tinta", suave: "text-suave" }[TRACOS[l.traco][0]]}`}><path d="M1 2h28" stroke="currentColor" strokeWidth={TRACOS[l.traco][1]} strokeDasharray={TRACOS[l.traco][2]?.join(" ")} strokeLinecap="round" /></svg><b>{l.nome}</b><Muda v={l.valores.at(-1)! - 1} casas={1} /></li>)}
        </ul>
        <Grafico opcao={opcao} className="mt-2 h-80" resumo={`Rendimento de ${diaBr(datas[0])} a ${diaBr(datas.at(-1)!)}: ${linhas.map((l) => `${l.nome} ${porcento(l.valores.at(-1)! - 1)}`).join(", ")}.`}
          tabela={{ colunas: ["Data", ...linhas.map((l) => l.nome)], linhas: amostra(datas.map((data) => ({ data }))).map((i) => [diaBr(datas[i]), ...linhas.map((l) => porcento(l.valores[i] - 1))]) }} />
      </>}
      <div className="mt-3 flex flex-wrap items-center gap-3"><span className="text-suave">Comparar com</span><Fichas nome="Comparar com" valor={ref} opcoes={REFERENCIAS} aoMudar={setRef} /></div>
      {saltos.length > 0 && <p className="mt-3 text-[0.9375rem] leading-snug"><Icone nome="alerta" className="mr-2 inline size-5 align-[-0.2em] text-destaque" />{saltos.map(curto).join(" e ")} passou por um desdobramento ou grupamento que a B3 não lista. O rendimento mostrado não vale para {saltos.length > 1 ? "eles" : "ele"}.</p>}
      <p className="mt-3 text-[0.9375rem] leading-snug text-suave">{desde && `Desde ${diaBr(desde)}, quando o mais novo deles começou a ter preço. `}Com os proventos reinvestidos, antes do imposto. O que passou não garante o que vem.{lista.some((a) => a.tipo === "bdr" || a.tipo === "etf") && " Os proventos de BDRs e ETFs não estão na lista da B3 e ficam de fora."}</p>
    </Painel>
  );
}

function Quadro({ lista, historico, balancos }: { lista: Cotacao[]; historico: Historico; balancos: (codigo: string) => Parameters<typeof indicadores>[1] }) {
  const contas = useMemo(() => lista.map((a) => indicadores(a, balancos(a.codigo), historico)), [lista, historico, balancos]);
  const linhas = [
    ["Preço", ...lista.map((a) => preco(a.valor))], ["Em 12 meses", ...lista.map((a) => <Muda key={a.codigo} v={a.ano} />)],
    ...INDICADORES.filter(([chave]) => contas.some((c) => c[chave] !== null)).map(([chave, nome, ajuda, escreve]) => [<abbr key={nome} title={ajuda} className="no-underline">{nome}</abbr>, ...contas.map((c) => (c[chave] === null ? "–" : escreve(c[chave] as number)))]),
  ];
  return <Tabela className="mt-3 max-h-none!" colunas={["", ...lista.map((a) => <Link key={a.codigo} to={doAtivo(a.codigo)} className="inline-flex min-h-11 items-center text-destaque underline underline-offset-4">{curto(a)}</Link>)]} linhas={linhas} />;
}
