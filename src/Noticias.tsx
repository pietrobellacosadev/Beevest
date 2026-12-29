import { useMemo, useState } from "react";
import { Link } from "react-router";
import { nomeDe, resume } from "../motor/carteira.ts";
import { cita } from "../motor/noticias.ts";
import { doAtivo } from "./areas.ts";
import { leJson, useBusca } from "./busca.ts";
import { abreCarteiras, useCarteiras } from "./carteiras.ts";
import { Espera, Fichas, Pagina, Painel } from "./Pagina.tsx";
import { DeQuinze } from "./ui.tsx";

export type Noticia = { url: string; titulo: string; fonte: string; em: number };
export const useNoticias = () => useBusca("noticias", leJson<Noticia[]>("/api/mercado/noticias"));

/** As notícias com os ativos que a pessoa tem e que elas citam. */
export function useMinhasNoticias() {
  const busca = useNoticias(), dados = useCarteiras(), tem = dados && typeof dados === "object" ? dados : undefined;
  const lista = useMemo(() => {
    const meus = [...new Set(tem?.carteiras.filter((k) => !k.simulada).flatMap((k) => resume(k.movimentacoes).posicoes.map((p) => p.codigo)) ?? [])].map((c) => tem!.ativos[c]).filter((a) => a && a.tipo !== "rendafixa");
    return busca.dados?.map((n) => ({ ...n, meus: meus.filter((a) => cita(n.titulo, a)) }));
  }, [busca.dados, tem]);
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
