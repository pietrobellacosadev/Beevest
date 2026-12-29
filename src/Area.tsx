import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import type { Area as Dados } from "./areas.ts";
import { Favo, Flor, Forma } from "./Colmeia.tsx";
import { Icone, type NomeDoIcone } from "./ui.tsx";

/** Na janela larga, a colmeia do início; no celular e no tablet, painéis com a lista das funções. */
type Props = Dados & { aviso?: ReactNode };
export const Area = ({ aviso, ...area }: Props) => { aviso ??= area.grupos.some(([, f]) => f.some(([, , , para]) => !para)) && "As funções vão abrir aos poucos."; return <><Paineis {...area} aviso={aviso} /><Colmeia {...area} aviso={aviso} /></>; };

/** Um ícone dentro de um favo. */
const Selo = ({ icone, className }: { icone: NomeDoIcone; className: string }) => (
  <span className={`selo grid shrink-0 place-items-center *:[grid-area:1/1] ${className}`}><Forma de="favo" /><Icone nome={icone} className="w-1/2" /></span>
);

const Paineis = ({ nome, icone, frase, grupos, aviso }: Props) => (
  <div className="malha area lg:hidden">
    <section className="painel painel-mel md:col-span-2">
      <Selo icone={icone} className="w-16" />
      <h1 className="mt-4">{nome}</h1>
      <p className="mt-2 text-lg leading-snug">{frase}</p>
      {aviso && <p className="mt-4 font-semibold">{aviso}</p>}
    </section>
    {grupos.map(([titulo, funcoes]) => (
      <section key={titulo} className={`painel ${grupos.length === 1 ? "md:col-span-2" : ""}`}>
        <h2>{titulo}</h2>
        <ul className="mt-2 divide-y divide-linha">
          {funcoes.map(([funcao, icone, linha, para]) => {
            const dentro = <><Selo icone={icone} className="w-11" /><div className="min-w-0 flex-1"><h3 className="leading-tight font-semibold">{funcao}</h3><p className="mt-0.5 text-[0.9375rem] leading-snug text-suave">{linha}</p></div></>, linhaDaLista = "flex items-center gap-4 py-3";
            return <li key={funcao} className="last:-mb-3">{para ? <Link to={para} className={linhaDaLista}>{dentro}<Icone nome="volta" className="size-5 shrink-0 rotate-180 text-suave" /></Link> : <div className={linhaDaLista}>{dentro}</div>}</li>;
          })}
        </ul>
      </section>
    ))}
  </div>
);

/** O lugar [coluna, fileira] de cada função em volta da flor, conforme quantas são. A marcada com `par` ocupa dois favos. */
const EM_VOLTA: Record<number, [coluna: number, fileira: number, par?: true][]> = {
  3: [[2, 1, true], [11, 2, true], [2, 3, true]],
  8: [[4, 1], [10, 1], [1, 2], [3, 2], [11, 2], [13, 2], [4, 3], [10, 3]],
  9: [[2, 1, true], [10, 1], [12, 1], [3, 2], [11, 2], [2, 3], [4, 3], [10, 3], [12, 3]],
  10: [[2, 1], [4, 1], [10, 1], [12, 1], [3, 2], [11, 2], [2, 3], [4, 3], [10, 3], [12, 3]],
};
/** Os favos de cor diferente, espalhados. */
const BRONZE: Record<number, number[]> = { 3: [0], 8: [2, 5], 9: [0, 4, 8], 10: [0, 3, 6, 9] };
const VAZIOS = [2, 4, 10, 12].flatMap((x) => [[x, 1], [x, 3]]).concat([1, 3, 11, 13].map((x) => [x, 2]));
const lugar = (x: number, y: number) => ({ "--x": x, "--y": y }) as CSSProperties;

function Colmeia({ nome, frase, grupos, aviso }: Props) {
  const funcoes = grupos.flatMap(([, f]) => f), lugares = EM_VOLTA[funcoes.length];
  const livre = ([x, y]: number[]) => !lugares.some(([c, f, par]) => f === y && x >= c && x < c + (par ? 4 : 2));
  return (
    <div className="malha colmeia inicio max-lg:hidden">
      <Flor>
        <h1 className="text-[calc(var(--c)*0.34)]!">{nome}</h1>
        <p className="mx-auto mt-1 max-w-[calc(var(--c)*1.8)] text-[max(1.0625rem,calc(var(--c)*0.095))] leading-snug text-balance">{frase}</p>
        <p className="mt-[min(0.75rem,var(--c)*0.06)] text-[max(0.9375rem,calc(var(--c)*0.08))] leading-snug font-semibold">{aviso}</p>
      </Flor>
      <h2 className="sr-only">O que vai ter aqui</h2>
      <ul className="contents">
        {funcoes.map(([funcao, icone, linha, para], i) => {
          const [x, y, par] = lugares[i];
          return (
            <Favo key={funcao} para={para} forma={<Forma de={par ? "par" : "favo"} />} className={`funcao ${par ? "par" : ""} ${BRONZE[funcoes.length].includes(i) ? "bronze" : ""}`} style={lugar(x, y)}>
              <Icone nome={icone} className="size-[calc(var(--c)*0.18)]" />
              <h3>{funcao}<small>{linha}</small></h3>
            </Favo>
          );
        })}
        {VAZIOS.filter(livre).map(([x, y]) => <Favo key={`${x} ${y}`} className="funcao vazio" style={lugar(x, y)} />)}
      </ul>
    </div>
  );
}
