import { type ReactNode, useEffect, useRef } from "react";
import { Link } from "react-router";
import { AREAS } from "./areas.ts";
import { Icone } from "./ui.tsx";

/** Uma página de dentro de uma área: o cabeçalho âmbar, com o caminho de volta, e os painéis embaixo. */
export const Pagina = ({ titulo, area, frase, topo, children }: { titulo: string; area: string; frase?: ReactNode; topo?: ReactNode; children?: ReactNode }) => (
  <div className="malha area carteira">
    <section className="painel painel-mel max-sm:pt-2 xl:col-span-3">
      <Link to={area} className="-ml-1 inline-flex min-h-11 items-center gap-1 self-start pr-2 font-semibold"><Icone nome="volta" />{AREAS.find((a) => a.para === area)?.nome ?? "Minha conta"}</Link>
      <h1 tabIndex={-1} className="text-[1.75rem]! sm:text-3xl! outline-none">{titulo}</h1>
      {frase && <p className="mt-1 max-w-2xl leading-snug">{frase}</p>}
      {topo}
    </section>
    {children}
  </div>
);

export const Painel = ({ titulo, lado, className = "", children }: { titulo: string; lado?: ReactNode; className?: string; children: ReactNode }) => (
  <section className={`painel ${className}`}>
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"><h2>{titulo}</h2>{lado}</div>
    {children}
  </section>
);

/** Uma escolha entre poucas opções. */
export const Fichas = <T extends string>({ nome, valor, opcoes, aoMudar, className = "" }: { nome: string; valor: T; opcoes: readonly (readonly [T, string])[]; aoMudar: (v: T) => void; className?: string }) => {
  const linha = useRef<HTMLFieldSetElement>(null);
  // No celular elas ficam numa linha que desliza: a escolhida precisa aparecer. Sem scrollIntoView, que rolaria a página junto.
  useEffect(() => { const l = linha.current!, e = l.querySelector(":checked")?.parentElement; if (e) l.scrollLeft = Math.min(Math.max(l.scrollLeft, e.offsetLeft + e.offsetWidth + 40 - l.clientWidth), e.offsetLeft - 40); }, [valor]);
  return <fieldset ref={linha} className={`fichas ${className}`}>
    <legend className="sr-only">{nome}</legend>
    {opcoes.map(([v, rotulo]) => <label key={v} className="ficha"><input type="radio" name={nome} className="sr-only" checked={valor === v} onChange={() => aoMudar(v)} />{rotulo}</label>)}
  </fieldset>;
};

/** Um número com o nome dele embaixo. */
export const Numero = ({ nome, children }: { nome: ReactNode; children: ReactNode }) => <div><dt>{nome}</dt><dd>{children}</dd></div>;
export const Numeros = ({ children, className = "" }: { children: ReactNode; className?: string }) => <dl className={`numeros ${className}`}>{children}</dl>;

export const Espera = ({ erro, refaz }: { erro?: string; refaz?: () => void }) => (erro
  ? <div role="alert" className="py-6 leading-snug"><p>{erro}</p>{refaz && <button type="button" onClick={refaz} className="min-h-11 font-semibold underline underline-offset-4">Tentar de novo</button>}</div>
  : <p role="status" className="demora py-6 text-suave">Abrindo…</p>);
