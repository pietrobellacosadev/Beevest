import type { Area as Dados } from "./areas.ts";
import { Forma } from "./Colmeia.tsx";
import { Icone, type NomeDoIcone } from "./ui.tsx";

/** Um ícone dentro de um favo. */
const Selo = ({ icone, className = "w-11" }: { icone: NomeDoIcone; className?: string }) => (
  <span className={`selo grid shrink-0 place-items-center *:[grid-area:1/1] ${className}`}><Forma de="favo" /><Icone nome={icone} className="w-1/2" /></span>
);

export const Area = ({ nome, icone, frase, grupos }: Dados) => (
  <div className="malha area">
    <section className="painel painel-mel md:max-lg:col-span-2">
      <Selo icone={icone} className="w-16 lg:w-20" />
      <h1 className="mt-4 lg:mt-6">{nome}</h1>
      <p className="mt-2 text-lg leading-snug">{frase}</p>
      <p className="mt-4 font-semibold">As funções vão abrir aos poucos.</p>
    </section>
    {grupos.map(([titulo, funcoes]) => (
      <section key={titulo} className={`painel ${grupos.length === 1 ? "md:col-span-2" : ""}`}>
        <h2>{titulo}</h2>
        <ul className="mt-2 divide-y divide-linha">
          {funcoes.map(([funcao, desenho, linha]) => (
            <li key={funcao} className="flex items-center gap-4 py-3 last:pb-0">
              <Selo icone={desenho} />
              <div className="min-w-0"><h3 className="leading-tight font-semibold">{funcao}</h3><p className="mt-0.5 text-[0.9375rem] leading-snug text-suave">{linha}</p></div>
            </li>
          ))}
        </ul>
      </section>
    ))}
  </div>
);
