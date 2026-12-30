import { Glass } from "glisse";
import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useLayoutEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router";
import { AREAS } from "./areas.ts";
import { Icone } from "./ui.tsx";

const INICIO = { para: "/", nome: "Início", icone: "inicio" as const }, ABAS = [INICIO, ...AREAS], EMBAIXO = [...AREAS.slice(0, 2), INICIO, ...AREAS.slice(2)];
/** No celular, o Início fica no meio, onde o polegar alcança. */
export const abasDe = (embaixo?: boolean) => (embaixo ? EMBAIXO : ABAS);

/** A navegação. Por cima dos links há uma cópia deles em âmbar, recortada em volta do escolhido: o recorte desliza e vai colorindo o que está embaixo. */
export function Abas({ embaixo, className }: { embaixo?: boolean; className: string }) {
  const { pathname } = useLocation(), abas = abasDe(embaixo);
  const parado = useReducedMotion();
  const barra = useRef<HTMLElement>(null);
  const [recorte, setRecorte] = useState<{ forma: string; desliza: boolean }>();
  useLayoutEffect(() => {
    const { children } = barra.current!;
    const mede = (desliza: boolean) => {
      const nav = barra.current, aba = nav?.querySelector<HTMLElement>("[aria-current]");
      if (!nav || !aba?.offsetWidth) return; // fora das abas ou barra escondida: fica onde estava
      const { offsetLeft: x, offsetTop: y, offsetWidth: l, offsetHeight: a } = aba;
      const forma = `inset(${y}px ${nav.clientWidth - x - l}px ${nav.clientHeight - y - a}px ${x}px round 99px)`;
      setRecorte((antes) => (antes?.forma === forma ? antes : { forma, desliza }));
    };
    mede(true);
    const vigia = new ResizeObserver(() => mede(false)); // a janela mudou ou a letra do site chegou: só acompanha
    for (const filho of children) vigia.observe(filho);
    return () => vigia.disconnect();
  }, [pathname]);
  const aba = embaixo ? "flex h-13 w-[min(4.5rem,18.5vw)] flex-col items-center justify-center gap-0.5 text-[0.625rem] leading-none font-semibold" : "px-3 py-2 font-semibold lg:px-4";
  const dentro = ({ nome, icone }: (typeof ABAS)[number]) => <>{embaixo && <Icone nome={icone} className="size-6.5" />}{nome}</>;
  return (
    <nav ref={barra} aria-label="Principal" className={`flex ${embaixo ? "rounded-full p-1" : "gap-1"} ${className}`}>
      {embaixo && <Glass aria-hidden className="abas absolute! inset-0 -z-10 rounded-full!" />}
      {abas.map((a) => <NavLink key={a.para} to={a.para} end={a.para === "/"} className={`${aba} rounded-full transition-colors hover:text-tinta ${embaixo ? "text-tinta" : "text-suave"}`}>{dentro(a)}</NavLink>)}
      {/* Só entra na tela já recortada: sem o recorte, cobriria a barra inteira. */}
      {recorte && <m.div aria-hidden initial={false} animate={{ clipPath: recorte.forma, opacity: /^\/(conta|privacidade)/.test(pathname) ? 0 : 1 }} transition={{ duration: parado || !recorte.desliza ? 0 : 0.7, ease: [0.45, 0, 0.1, 1] }} className={`escolhida pointer-events-none absolute inset-0 flex ${embaixo ? "p-1" : "gap-1"}`}>
        {abas.map((a) => <span key={a.para} className={aba}>{dentro(a)}</span>)}
      </m.div>}
    </nav>
  );
}
