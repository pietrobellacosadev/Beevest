import type { CSSProperties, ReactNode } from "react";
import type { Area as Dados } from "./areas.ts";
import { Favo, Flor, Forma } from "./Colmeia.tsx";
import { Icone } from "./ui.tsx";

type Lugar = [coluna: number, fileira: number, par?: true];
/** O lugar de cada função, conforme quantas são. A marcada com `par` ocupa dois favos. Na janela larga elas ficam em volta da flor; no celular e no tablet, embaixo do nome, em fileiras de dois e de três que cabem na tela sem rolar. */
const EM_VOLTA: Record<number, Lugar[]> = {
  4: [[2, 1, true], [10, 1, true], [2, 3, true], [10, 3, true]],
  8: [[4, 1], [10, 1], [1, 2], [3, 2], [11, 2], [13, 2], [4, 3], [10, 3]],
  9: [[2, 1, true], [10, 1], [12, 1], [3, 2], [11, 2], [2, 3], [4, 3], [10, 3], [12, 3]],
  10: [[2, 1], [4, 1], [10, 1], [12, 1], [3, 2], [11, 2], [2, 3], [4, 3], [10, 3], [12, 3]],
};
const EMBAIXO: Record<number, Lugar[]> = {
  4: [[6, 2, true], [5, 3], [7, 3, true], [6, 4, true]],
  8: [[6, 2], [8, 2], [5, 3, true], [9, 3], [6, 4], [8, 4], [5, 5], [7, 5, true]],
  9: [[6, 2], [8, 2], [5, 3], [7, 3], [9, 3], [6, 4], [8, 4], [5, 5, true], [9, 5]],
  10: [[6, 2], [8, 2], [5, 3], [7, 3], [9, 3], [6, 4], [8, 4], [5, 5], [7, 5], [9, 5]],
};
/** Os favos de cor diferente, espalhados. */
const BRONZE: Record<number, number[]> = { 4: [0, 3], 8: [2, 5], 9: [0, 4, 8], 10: [0, 3, 6, 9] };
const VAZIOS = [2, 4, 10, 12].flatMap((x) => [[x, 1], [x, 3]]).concat([1, 3, 11, 13].map((x) => [x, 2])), BEIRAS = [[4, 2], [10, 2], [4, 4], [10, 4], [5, 5], [7, 5], [9, 5]];
const lugar = ([x, y, par]: Lugar, [cx, cy, cpar]: Lugar) => ({ "--x": x, "--y": y, "--n": par ? 4 : 2, "--cx": cx, "--cy": cy, "--cn": cpar ? 4 : 2 }) as CSSProperties;

export function Area({ nome, frase, grupos, aviso }: Dados & { aviso?: ReactNode }) {
  const funcoes = grupos.flatMap(([, f]) => f), lugares = EM_VOLTA[funcoes.length], embaixo = EMBAIXO[funcoes.length];
  const livre = (ocupados: Lugar[]) => ([x, y]: number[]) => !ocupados.some(([c, f, par]) => f === y && x >= c && x < c + (par ? 4 : 2));
  return (
    <div className="malha colmeia inicio baixa">
      <Flor baixa="trio">
        <h1>{nome}</h1>
        <p className={`frase ${aviso ? "max-lg:hidden" : ""}`}>{frase}</p>
        <p className="aviso">{aviso}</p>
      </Flor>
      <h2 className="sr-only">Funções</h2>
      <ul className="contents">
        {funcoes.map(([funcao, icone, linha, para], i) => {
          const [, , par] = lugares[i], [, , cpar] = embaixo[i];
          return (
            <Favo key={funcao} para={para} className={`funcao ${par ? "par" : ""} ${cpar ? "par-c" : ""} ${BRONZE[funcoes.length].includes(i) ? "bronze" : ""}`} style={lugar(lugares[i], embaixo[i])}
              forma={<><Forma de={par ? "par" : "favo"} className="max-lg:hidden" /><Forma de={cpar ? "par" : "favo"} className="lg:hidden" /></>}>
              <Icone nome={icone} className="" />
              <h3>{funcao}<small>{linha}</small></h3>
            </Favo>
          );
        })}
        {VAZIOS.filter(livre(lugares)).map(([x, y]) => <Favo key={`${x} ${y}`} className="funcao vazio max-lg:hidden" style={lugar([x, y], [x, y])} />)}
        {BEIRAS.filter(livre(embaixo)).map(([x, y]) => <Favo key={`beira ${x} ${y}`} className="funcao vazio lg:hidden" style={lugar([x, y], [x, y])} />)}
      </ul>
    </div>
  );
}
