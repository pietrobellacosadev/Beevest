import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { diaBr, hoje, nomeDe } from "../motor/carteira.ts";
import { acumula, type Historico, soma } from "../motor/evolucao.ts";
import { ajustados, indicadores, pagaPorFora, retorno, saltoSemAviso } from "../motor/indicadores.ts";
import { doAtivo } from "./areas.ts";
import { Distribuiu, INDICADORES, useFundamentos } from "./Ativo.tsx";
import { Explica } from "./BeeAI.tsx";
import { INDICES, useHistorico } from "./busca.ts";
import { type Cotacao, useEstas } from "./Cotacoes.tsx";
import { doAtivo as fatosDo } from "./fatos.ts";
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
  const [periodo, setPeriodo] = useState<Periodo>("12"), [ref, setRef] = useState("CDI");
  // A lista mudou: o campo ou o botão que estava com o foco sumiu. Para quem usa o teclado, ele vai para o campo novo ou para o título.
  const pagina = useRef<HTMLDivElement>(null), foco = useRef("");
  useEffect(() => { if (foco.current) (pagina.current!.querySelector<HTMLElement>(foco.current) ?? pagina.current!.querySelector("h1"))?.focus(); foco.current = ""; }, [codigos]);
  const troca = (novos: string[]) => { foco.current = novos.length > codigos.length ? "input[role=combobox]" : "h1"; setBusca(novos.length ? { ativos: novos.join("|") } : {}, { replace: true }); };
  const pronto = cotacoes.dados && historico.dados && fundos.dados && !cotacoes.velho && !historico.velho && !fundos.velho;
  const lista = pronto ? codigos.flatMap((c) => cotacoes.dados!.find((a) => a.codigo === c) ?? []) : [], erro = cotacoes.erro || historico.erro || fundos.erro;
  return (
    <div ref={pagina}><Pagina titulo="Comparador" area="/mercado" frase="Coloque até quatro investimentos lado a lado." topo={codigos.length > 0 && (
      <ul className="mt-4 flex flex-wrap gap-2">
        {codigos.map((c) => [c, nomeDe(cotacoes.dados?.find((a) => a.codigo === c) ?? { codigo: c, tipo: "", nome: "" })]).map(([c, nome]) => <li key={c}><button type="button" aria-label={`Tirar ${nome}`} onClick={() => troca(codigos.filter((x) => x !== c))} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-noite pr-3 pl-5 font-semibold text-branco">{nome}<Icone nome="mais" className="size-5 rotate-45" /></button></li>)}
      </ul>
    )}>
      {codigos.length < MAXIMO && <section className="painel xl:col-span-3"><EscolheAtivo key={codigos.join("|")} nome={codigos.length ? "Adicionar outro" : "O primeiro investimento"} aoMudar={(a) => a && troca([...codigos, a.codigo])} /></section>}
      {codigos.length > 0 && (!pronto ? <section className="painel xl:col-span-3"><Espera erro={erro} refaz={() => { cotacoes.refaz(); historico.refaz(); fundos.refaz(); }} /></section>
        : !lista.length ? <section className="painel xl:col-span-3"><p>Estes códigos não estão na lista do Beevest.</p></section> : <>
          <Rendimento lista={lista} historico={historico.dados!} {...{ periodo, setPeriodo, refe: ref, setRef }} />
          <Painel titulo="Indicadores" className="xl:col-span-3"><Quadro lista={lista} historico={historico.dados!} balancos={(c) => fundos.dados![c]?.balancos ?? []} /></Painel>
          {lista.length > 1 && <Explica extra qual="comparar" className="xl:col-span-3" fatos={lista.map((a) => fatosDo(a, historico.dados!, fundos.dados![a.codigo]?.setor, fundos.dados![a.codigo]?.balancos ?? [])).join("\n\n")} />}
        </>)}
    </Pagina></div>
  );
}

type Escolha = { periodo: Periodo; setPeriodo: (p: Periodo) => void; refe: string; setRef: (r: string) => void };
function Rendimento({ lista: todos, historico, periodo, setPeriodo, refe: ref, setRef }: { lista: Cotacao[]; historico: Historico } & Escolha) {
  // Quem parou de ser negociado antes do período apareceria parado em 0%, como se não tivesse perdido nada.
  const lista = useMemo(() => todos.filter((a) => a.data >= desdeQuando(+periodo)), [todos, periodo]), parados = todos.filter((a) => a.data < soma(hoje(), -30));
  const { linhas, datas, desde } = useMemo(() => {
    // Todos partem do mesmo dia: o primeiro em que o mais novo deles já tinha preço.
    const pedido = desdeQuando(+periodo), series = lista.map((a) => retorno(a.codigo, historico, pedido)), desde = series.reduce((d, s) => (s[0] && s[0][0] > d ? s[0][0] : d), pedido);
    const cortadas = lista.map((a) => retorno(a.codigo, historico, desde)), datas = [...new Set([desde, ...cortadas.flatMap((s) => s.map(([d]) => d))])].filter((d) => d && d >= desde).sort();
    const linhas = lista.map((a, i) => { let j = 0; const s = cortadas[i]; return { nome: curto(a), traco: todos.indexOf(a), valores: datas.map((d) => { while (s[j + 1]?.[0] <= d) j++; return s[j]?.[1] ?? 1; }) }; });
    if (ref && historico.series[ref] && datas.length) linhas.push({ nome: INDICES[ref as keyof typeof INDICES], traco: MAXIMO, valores: acumula(ref, historico.series, datas) });
    return { linhas, datas, desde: pedido && desde > pedido && Date.parse(desde) - Date.parse(pedido) > 7 * 864e5 ? desde : "" };
  }, [lista, todos, historico, periodo, ref]);
  const opcao = useCallback((cor: Cores) => ({
    ...noTempo(cor, datas, (v) => porcento(v, 0)),
    tooltip: { trigger: "axis", ...quadro(cor), formatter: ([{ dataIndex: i }]: { dataIndex: number }[]) => dica({ titulo: diaBr(datas[i]), linhas: linhas.map((l) => ({ cor: cor[TRACOS[l.traco][0]], nome: l.nome, valor: porcento(l.valores[i] - 1) })) }) },
    series: linhas.map((l) => ({ type: "line", name: l.nome, data: l.valores.map((v) => v - 1), showSymbol: false, color: cor[TRACOS[l.traco][0]], lineStyle: { width: TRACOS[l.traco][1], type: TRACOS[l.traco][2] ?? "solid" } })),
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
      {parados.length > 0 && <p className="mt-3 text-[0.9375rem] leading-snug"><Icone nome="alerta" className="mr-2 inline size-5 align-[-0.2em] text-destaque" />{parados.map((a) => `${curto(a)} não tem preço desde ${diaBr(a.data)}.`).join(" ")}</p>}
      <Distribuiu codigos={lista.map((a) => a.codigo)} historico={historico} desde={datas[0] ?? ""} />
      <p className="mt-3 text-[0.9375rem] leading-snug text-suave">{desde && `Desde ${diaBr(desde)}, quando o mais novo deles começou a ter preço. `}Com os proventos reinvestidos, antes do imposto. O que passou não garante o que vem.{lista.some(pagaPorFora) && " O que BDRs, ETFs, outros fundos e títulos do Tesouro com juros semestrais pagam pelo caminho não está nos dados e fica de fora."}</p>
    </Painel>
  );
}

function Quadro({ lista, historico, balancos }: { lista: Cotacao[]; historico: Historico; balancos: (codigo: string) => Parameters<typeof indicadores>[1] }) {
  const contas = useMemo(() => lista.map((a) => indicadores(a, balancos(a.codigo), historico)), [lista, historico, balancos]);
  const linhas = [
    ["Preço", ...lista.map((a) => preco(a.valor))], ["Preço em 12 meses, sem proventos", ...lista.map((a) => <Muda key={a.codigo} v={a.ano} />)],
    ...INDICADORES.filter(([chave]) => contas.some((c) => c[chave] !== null)).map(([chave, nome, ajuda, escreve]) => [<abbr key={nome} title={ajuda} className="no-underline">{nome}</abbr>, ...contas.map((c) => (c[chave] === null ? "–" : escreve(c[chave] as number)))]),
  ];
  return <Tabela className="mt-3 max-h-none! [&_:is(th,td)]:px-1.5 [&_tbody_th]:whitespace-normal" colunas={["", ...lista.map((a) => <Link key={a.codigo} to={doAtivo(a.codigo)} className="inline-flex min-h-11 items-center text-destaque underline underline-offset-4">{curto(a)}</Link>)]} linhas={linhas} />;
}
