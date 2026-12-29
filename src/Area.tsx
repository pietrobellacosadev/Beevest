import type { CSSProperties } from "react";
import type { Area as Dados } from "./areas.ts";
import { Favo, Flor, Forma } from "./Colmeia.tsx";
import { Icone } from "./ui.tsx";

/** No computador, o lugar [coluna, fileira] de cada função em volta da flor, conforme quantas são. A linha marcada com `par` ocupa dois favos. */
const EM_VOLTA: Record<number, [coluna: number, fileira: number, par?: true][]> = {
  3: [[2, 1, true], [11, 2, true], [2, 3, true]],
  8: [[4, 1], [10, 1], [1, 2], [3, 2], [11, 2], [13, 2], [4, 3], [10, 3]],
  9: [[2, 1, true], [10, 1], [12, 1], [3, 2], [11, 2], [2, 3], [4, 3], [10, 3], [12, 3]],
  10: [[2, 1], [4, 1], [10, 1], [12, 1], [3, 2], [11, 2], [2, 3], [4, 3], [10, 3], [12, 3]],
};
/** No celular, embaixo da flor, em fileiras de três e de dois. */
const embaixo = (i: number) => (i % 5 < 3 ? [5 + 2 * (i % 5), 4 + 2 * Math.floor(i / 5)] : [2 * (i % 5), 5 + 2 * Math.floor(i / 5)]);
/** Os favos de cor diferente, espalhados. */
const BRONZE: Record<number, number[]> = { 3: [0], 8: [2, 5], 9: [0, 4, 8], 10: [0, 3, 6, 9] };
const VAZIOS = [2, 4, 10, 12].flatMap((x) => [[x, 1], [x, 3]]).concat([1, 3, 11, 13].map((x) => [x, 2]));

export function Area({ nome, frase, funcoes }: Dados) {
  const lugares = EM_VOLTA[funcoes.length];
  const livre = ([x, y]: number[]) => !lugares.some(([c, f, par]) => f === y && x >= c && x < c + (par ? 4 : 2));
  return (
    <div className="malha colmeia inicio">
      <Flor>
        <h1 className="text-[min(2.5rem,var(--c)*0.36)]! lg:text-[calc(var(--c)*0.34)]!">{nome}</h1>
        <p className="mx-auto mt-1 max-w-[min(20rem,var(--c)*1.8)] text-[min(1.125rem,3.7vw)] leading-snug text-balance lg:max-w-[calc(var(--c)*1.8)] lg:text-[max(1.0625rem,calc(var(--c)*0.095))]">{frase}</p>
        <p className="mt-[min(0.75rem,var(--c)*0.06)] text-[min(0.9375rem,3.4vw)] leading-snug font-semibold lg:text-[max(0.9375rem,calc(var(--c)*0.08))]">As funções vão abrir aos poucos.</p>
      </Flor>
      <h2 className="sr-only">O que vai ter aqui</h2>
      <ul className="contents">
        {funcoes.map(([funcao, icone, linha], i) => {
          const [x, y, par] = lugares[i], [mx, my] = embaixo(i), sozinha = i % 5 === 3 && i === funcoes.length - 1; // a que sobra na fileira de dois ocupa os dois favos
          return (
            <Favo
              key={funcao} className={`funcao ${par ? "par" : ""} ${sozinha ? "sozinha" : ""} ${BRONZE[funcoes.length].includes(i) ? "bronze" : ""}`}
              style={{ "--x": x, "--y": y, "--mx": mx, "--my": my } as CSSProperties}
              forma={<><Forma de={sozinha ? "par" : "favo"} className="lg:hidden" /><Forma de={par ? "par" : "favo"} className="max-lg:hidden" /></>}
            >
              <Icone nome={icone} className="size-[min(1.75rem,var(--c)*0.24)] lg:size-[calc(var(--c)*0.18)]" />
              <h3>{funcao}<small>{linha}</small></h3>
            </Favo>
          );
        })}
        {VAZIOS.filter(livre).map(([x, y]) => <Favo key={`${x} ${y}`} className="funcao vazio max-lg:hidden" style={{ "--x": x, "--y": y } as CSSProperties} />)}
        {[[3, 2], [11, 2]].map(([mx, my]) => <Favo key={mx} className="funcao vazio lg:hidden" style={{ "--mx": mx, "--my": my } as CSSProperties} />)}
      </ul>
    </div>
  );
}
