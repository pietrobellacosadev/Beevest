import type { ReactNode } from "react";
import { Link, Navigate } from "react-router";
import { avalia, hoje, nomeDe } from "../motor/carteira.ts";
import { soma } from "../motor/evolucao.ts";
import { ehTitulo } from "../motor/rendafixa.ts";
import { faixaDaNota, PESOS, score } from "../motor/score.ts";
import { doAtivo } from "./areas.ts";
import type { Dados } from "./carteiras.ts";
import { ComCarteiras } from "./Carteiras.tsx";
import { useEstas } from "./Cotacoes.tsx";
import { Espera, Pagina, Painel } from "./Pagina.tsx";
import { semNada, useEscolha } from "./Resultados.tsx";
import { CLASSES } from "./Resumo.tsx";
import { DeQuinze, Dinheiro, numero } from "./ui.tsx";

export const Score = () => <ComCarteiras fora={<Navigate to="/carteira" replace />}>{(dados) => <Dentro {...dados} />}</ComCarteiras>;

type Nota = NonNullable<ReturnType<typeof score>>;
const cento = (v: number) => `${Math.round(v * 100)}%`;

/** A nota das carteiras escolhidas. O volume negociado de cada papel diz se dá para vender depressa. */
export function useScore(escolhidas: Dados["carteiras"], ativos: Dados["ativos"]) {
  const contas = escolhidas.map((k) => avalia(k.movimentacoes, ativos)), itens = contas.flatMap((k) => k.itens), codigos = [...new Set(itens.map((i) => i.codigo))].filter((c) => !ehTitulo(c));
  const cotacoes = useEstas(codigos), logo = new Set(escolhidas.flatMap((k) => k.titulos.filter((t) => t.diaria || t.vencimento <= soma(hoje(), 30)).map((t) => t.codigo)));
  const pronto = !codigos.length || (cotacoes.dados && !cotacoes.velho);
  return { ...cotacoes, nota: pronto ? score(itens.map((i) => ({ codigo: i.codigo, tipo: i.ativo.tipo, valor: i.valor, giro: cotacoes.dados?.find((c) => c.codigo === i.codigo && c.data >= soma(hoje(), -15))?.volume, /* o volume de um papel que parou de ser negociado não serve */ sai: logo.has(i.codigo) })), contas.reduce((s, k) => s + k.caixa, 0)) : undefined, pronto };
}

function Dentro(dados: Dados) {
  const { escolhidas, seletor } = useEscolha(dados), { nota: n, pronto, erro, refaz } = useScore(escolhidas, dados.ativos), topo = <div className="mt-4">{seletor}</div>;
  if (!dados.carteiras.some((k) => k.movimentacoes.length)) return semNada("Score da carteira");
  if (!n) return <Pagina titulo="Score da carteira" area="/carteira" topo={topo}><section className="painel xl:col-span-3">{pronto ? <p>Esta carteira está vazia agora.</p> : <Espera erro={erro} refaz={refaz} />}</section></Pagina>;
  const nome = (codigo: string) => nomeDe(dados.ativos[codigo]);
  return (
    <Pagina titulo="Score da carteira" area="/carteira" topo={<>
      <p className="mt-1 flex items-baseline gap-2 font-bold"><span className="text-6xl leading-none tracking-tight tabular-nums">{n.nota}</span><span className="text-xl">de 100</span></p>
      <p className="mt-2 text-xl font-semibold">{faixaDaNota(n.nota)}</p>
      {topo}
    </>}>
      <Criterio titulo="Diversificação" nota={n.notas.diversificacao} peso={PESOS.diversificacao}>
        <p>{n.classes.length === 1 ? "Está tudo em um tipo de investimento" : `São ${n.classes.length} tipos de investimento`}, com {numero(n.nAtivos, 1)} posições de peso parecido.</p>
        <p className="text-suave">Vale a nota inteira com três tipos e dez posições do mesmo tamanho. Um ETF que reúne muitos papéis conta como dez.</p>
      </Criterio>
      <Criterio titulo="Concentração" nota={n.notas.concentracao} peso={PESOS.concentracao}>
        <p>{n.sozinhos.length ? <><b>{nome(n.sozinhos[0].nome)}</b> é {cento(n.maior)} do total{n.sozinhos.length > 1 && <>, e {n.sozinhos.length > 2 ? "as três maiores posições" : "as duas maiores"} somam {cento(n.tres)}</>}.</> : "Nada depende de uma empresa ou de um banco só."}</p>
        <p className="text-suave">Perde pontos quando uma posição passa de 10% ou três passam de 30%. O Tesouro, os ETFs de muitos papéis e o dinheiro não contam.</p>
      </Criterio>
      <Criterio titulo="Liquidez" nota={n.notas.liquidez} peso={PESOS.liquidez}>
        <p>{cento(n.rapido)} do total vira dinheiro em poucos dias.</p>
        <p className="text-suave">Vale a nota inteira a partir de 50%. Papel da bolsa só conta se o que você tem é até 10% do que ele negocia em um dia, e título, se você pode resgatar ou se vence em 30 dias.</p>
      </Criterio>
      <Painel titulo="Suas maiores posições" className="xl:col-span-2">
        <DeQuinze key={escolhidas.map((k) => k.id).join()} itens={n.ativos}>{(a) => <Barra key={a.nome} nome={<Link to={ehTitulo(a.nome) ? `${doAtivo(a.nome)}?carteira=${escolhidas.find((k) => k.titulos.some((t) => t.codigo === a.nome))!.id}` : doAtivo(a.nome)}>{nome(a.nome)}</Link>} valor={a.valor} peso={a.peso} />}</DeQuinze>
      </Painel>
      <Painel titulo="Por tipo"><ul className="mt-2">{n.classes.map((c) => <Barra key={c.nome} nome={CLASSES[c.nome]} valor={c.valor} peso={c.peso} />)}</ul></Painel>
      <section className="painel xl:col-span-3"><p className="leading-snug text-suave">A nota mede só o equilíbrio da carteira. Ela não diz se um investimento é bom nem o que comprar ou vender, e uma nota baixa pode ser uma escolha sua.</p></section>
    </Pagina>
  );
}

const Criterio = ({ titulo, nota, peso, children }: { titulo: string; nota: Nota["notas"][keyof Nota["notas"]]; peso: number; children: ReactNode }) => (
  <Painel className="h-full" titulo={titulo} lado={<span className="text-suave">{peso}% da nota</span>}>
    <p className="mt-2 text-4xl leading-none font-bold tabular-nums">{nota}<span className="sr-only"> de 100</span></p>
    <div aria-hidden className="mt-3 h-2 rounded-full bg-linha"><div className="h-full rounded-full bg-ambar" style={{ width: `${nota}%` }} /></div>
    <div className="mt-3 grid gap-2 leading-snug">{children}</div>
  </Painel>
);
const Barra = ({ nome, valor, peso }: { nome: ReactNode; valor: number; peso: number }) => (
  <li className="py-2">
    <div className="flex flex-wrap justify-between gap-x-3 leading-snug"><span className="min-w-0 flex-1 basis-28 font-semibold wrap-break-word">{nome}</span><span className="ml-auto shrink-0"><Dinheiro curto valor={valor} /> <b className="inline-block w-12 text-right tabular-nums">{cento(peso)}</b></span></div>
    <div aria-hidden className="mt-1 h-2 rounded-full bg-linha"><div className="h-full rounded-full bg-ambar" style={{ width: `${peso * 100}%` }} /></div>
  </li>
);
