import type { ReactNode } from "react";

/** Favos encaixados: duas e uma por fileira no celular, quatro e três no computador (as posições estão no estilo.css). */
export const Colmeia = ({ children }: { children: ReactNode }) => <ul className="colmeia">{children}</ul>;

export const Favo = ({ children }: { children: ReactNode }) => (
  <li className="favo">
    <svg viewBox="0 0 100 115.470" aria-hidden><path d="M50 3 97.400 30.367v54.735L50 112.470 2.600 85.102V30.367z" /></svg>
    <span className="px-[12%] text-center leading-tight font-semibold text-balance">{children}</span>
  </li>
);
