import type { AREAS } from "./areas.ts";
import { Colmeia, Favo } from "./Colmeia.tsx";

export const Area = ({ nome, frase, funcoes }: (typeof AREAS)[number]) => (
  <div className="pagina">
    <h1>{nome}</h1>
    <p className="mt-2 max-w-xl text-lg text-suave">{frase}</p>
    <p className="mt-6 mb-5 text-suave">Estas funções ainda estão em construção.</p>
    <Colmeia>{funcoes.map((f) => <Favo key={f}>{f}</Favo>)}</Colmeia>
  </div>
);
