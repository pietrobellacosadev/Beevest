import { useMemo, useState } from "react";
import { Link } from "react-router";
import { nomeDe, resume } from "../motor/carteira.ts";
import { cita } from "../motor/noticias.ts";
import { doAtivo } from "./areas.ts";
import { Explica } from "./BeeAI.tsx";
import { leJson, useBusca } from "./busca.ts";
import { abreCarteiras, type Carteira, useCarteiras } from "./carteiras.ts";
import { Espera, Fichas, Pagina, Painel } from "./Pagina.tsx";
import { DeQuinze } from "./ui.tsx";

export type Noticia = { url: string; titulo: string; fonte: string; em: number };
export const useNoticias = () => useBusca("noticias", leJson<Noticia[]>("/api/mercado/noticias"));

/** As notícias com os ativos que a pessoa tem e que elas citam. */
/** Sem `escolhidas`, valem todas as carteiras de verdade. */
export function useMinhasNoticias(escolhidas?: Carteira[]) {
  const busca = useNoticias(), dados = useCarteiras(), tem = dados && typeof dados === "object" ? dados : undefined;
  const lista = useMemo(() => {
    const meus = [...new Set((escolhidas ?? tem?.carteiras.filter((k) => !k.simulada))?.flatMap((k) => resume(k.movimentacoes).posicoes.map((p) => p.codigo)) ?? [])].map((c) => tem!.ativos[c]).filter((a) => a && a.tipo !== "rendafixa");
    return busca.dados?.map((n) => ({ ...n, meus: meus.filter((a) => cita(n.titulo, a)) }));
  }, [busca.dados, tem, escolhidas]);
  return { ...busca, lista, carteiras: dados };
}

const HORA = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }), DIA = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long" });
const quando = (em: number) => { const d = new Date(em * 1000), dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return `${dias === 0 ? "Hoje" : dias === 1 ? "Ontem" : DIA.format(d)}, ${HORA.format(d)}`; };

export const ListaDeNoticias = ({ itens }: { itens: NonNullable<ReturnType<typeof useMinhasNoticias>["lista"]> }) => (
  <DeQuinze itens={itens} className="divide-y divide-linha">
    {(n) => (
      <li key={n.url} className="py-3">
        <a href={n.url} target="_blank" rel="noopener noreferrer" className="block py-1 text-lg leading-snug font-semibold hover:underline focus-visible:underline">{n.titulo}<span className="sr-only"> (abre em outra aba)</span></a>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9375rem] text-suave"><span>{n.fonte} · {quando(n.em)}</span>{n.meus.map((a) => <Link key={a.codigo} to={doAtivo(a.codigo)} className="rounded-full bg-ambar/15 px-3 py-0.5 font-semibold text-tinta">{nomeDe(a)}</Link>)}</p>
      </li>
    )}
  </DeQuinze>
);

export function Noticias() {
  const { lista, erro, refaz, carteiras } = useMinhasNoticias(), [filtro, setFiltro] = useState("tudo");
  const fontes = [...new Set(lista?.map((n) => n.fonte))].sort(), itens = lista?.filter((n) => filtro === "tudo" || (filtro === "minhas" ? n.meus.length : n.fonte === filtro)) ?? [];
  return (
    <Pagina titulo="Notícias" area="/mercado" frase="As manchetes de economia e de investimentos. A notícia inteira abre no site de quem escreveu.">
      <Painel titulo="Últimas" className="xl:col-span-3">
        {!lista ? <Espera erro={erro} refaz={refaz} /> : <>
          <Fichas className="mt-3" nome="Quais notícias" valor={filtro} opcoes={[["tudo", "Todas"], ["minhas", "Dos meus ativos"], ...fontes.map((f) => [f, f] as const)]} aoMudar={setFiltro} />
          {filtro === "minhas" && typeof carteiras === "string" ? <Espera erro={carteiras === "falhou" ? "Não deu para abrir suas carteiras. Confira a internet." : ""} refaz={abreCarteiras} /> : itens.length ? <ListaDeNoticias key={filtro} itens={itens} /> : <p className="py-6 text-suave">{filtro === "minhas" ? "Nenhuma manchete recente cita os seus ativos." : "Ainda não há notícias aqui."}</p>}
        </>}
      </Painel>
    </Pagina>
  );
}

/** As manchetes que falam do que a pessoa tem, do ativo mais citado ao menos. */
export function NoticiasDaCarteira() {
  const { lista, erro, refaz, carteiras } = useMinhasNoticias(), minhas = lista?.filter((n) => n.meus.length) ?? [], [qual, setQual] = useState("tudo");
  const ativos = [...Map.groupBy(minhas.flatMap((n) => n.meus), (a) => a.codigo).values()].sort((a, b) => b.length - a.length), itens = minhas.filter((n) => qual === "tudo" || n.meus.some((a) => a.codigo === qual));
  const abrindo = typeof carteiras === "string" || !lista;
  return (
    <Pagina titulo="Notícias da carteira" area="/beeai" frase="As manchetes que citam o que você tem.">
      <Painel titulo="Manchetes" className="xl:col-span-2">
        {abrindo ? <Espera erro={erro || (carteiras === "falhou" ? "Não deu para abrir suas carteiras. Confira a internet." : "")} refaz={() => { refaz(); abreCarteiras(); }} /> : !minhas.length ? <p className="py-6 leading-snug">Nenhuma manchete recente cita os seus ativos. <Link to="/mercado/noticias" className="font-semibold underline underline-offset-4">Ver todas as notícias</Link></p> : <>
          {ativos.length > 1 && <Fichas className="mt-3" nome="De qual ativo" valor={qual} opcoes={[["tudo", "Todos"], ...ativos.slice(0, 8).map(([a]) => [a.codigo, `${nomeDe(a)}`] as const)]} aoMudar={setQual} />}
          <ListaDeNoticias key={qual} itens={itens} />
        </>}
      </Painel>
      {!abrindo && minhas.length > 0 && <Explica qual="noticias" titulo="Do que elas tratam" className="xl:self-start" fatos={["Manchetes recentes que citam os ativos da pessoa. São só os títulos.", ...minhas.slice(0, 25).map((n) => `- "${n.titulo}" (${n.fonte}, ${quando(n.em)}), cita ${n.meus.map(nomeDe).join(" e ")}`)].join("\n")} />}
    </Pagina>
  );
}
