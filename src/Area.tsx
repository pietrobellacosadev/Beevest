import type { Area as Dados, Funcao } from "./areas.ts";
import { Forma } from "./Colmeia.tsx";
import { Icone, type NomeDoIcone } from "./ui.tsx";

/** Um ícone dentro de um favo. */
export const Selo = ({ icone, className = "w-11" }: { icone: NomeDoIcone; className?: string }) => (
  <span className={`selo grid shrink-0 place-items-center *:[grid-area:1/1] ${className}`}><Forma de="favo" /><Icone nome={icone} className="w-1/2" /></span>
);

/** Uma linha por item: favo com ícone, nome e explicação curta. */
export const Lista = ({ itens }: { itens: Funcao[] }) => (
  <ul className="mt-2 flex flex-1 flex-col divide-y divide-linha">
    {itens.map(([nome, icone, linha]) => (
      <li key={nome} className="flex flex-1 items-center gap-4 py-3 last:pb-0 alto:gap-5">
        <Selo icone={icone} className="w-11 alto:w-14" />
        <div className="min-w-0"><h3 className="leading-tight font-semibold alto:text-xl">{nome}</h3><p className="mt-0.5 text-[0.9375rem] leading-snug text-suave alto:text-base">{linha}</p></div>
      </li>
    ))}
  </ul>
);

export const Area = ({ nome, icone, frase, grupos }: Dados) => (
  <div className="malha area">
    <section className="painel painel-mel md:max-lg:col-span-2">
      <Selo icone={icone} className="w-16 lg:w-20 alto:w-32" />
      <h1 className="mt-4 lg:mt-auto lg:pt-6 alto:text-6xl">{nome}</h1>
      <p className="mt-2 text-lg leading-snug alto:text-xl">{frase}</p>
      <p className="mt-4 font-semibold">As funções vão abrir aos poucos.</p>
    </section>
    {grupos.map(([titulo, funcoes]) => (
      <section key={titulo} className={`painel ${grupos.length === 1 ? "md:col-span-2" : ""}`}>
        <h2>{titulo}</h2>
        <Lista itens={funcoes} />
      </section>
    ))}
  </div>
);
