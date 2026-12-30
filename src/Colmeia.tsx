import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import { Abelha } from "./Logo.tsx";

/** Um favo, dois, três, cinco ou sete unidos: contornos da mesma malha, por isso qualquer mistura deles se encaixa. [largura, altura, contorno], com o favo valendo 100 de largura. */
const FORMAS = {
  favo: [100, 115.47, "M43.1 6.3Q50 2.3 56.9 6.3L91.1 26Q98 30 98 38L98 77.4Q98 85.4 91.1 89.4L56.9 109.2Q50 113.2 43.1 109.2L8.9 89.4Q2 85.4 2 77.4L2 38Q2 30 8.9 26z"],
  par: [200, 115.47, "M43.1 6.3Q50 2.3 56.9 6.3L93.1 27.2Q100 31.2 106.9 27.2L143.1 6.3Q150 2.3 156.9 6.3L191.1 26Q198 30 198 38L198 77.4Q198 85.4 191.1 89.4L156.9 109.2Q150 113.2 143.1 109.2L106.9 88.3Q100 84.3 93.1 88.3L56.9 109.2Q50 113.2 43.1 109.2L8.9 89.4Q2 85.4 2 77.4L2 38Q2 30 8.9 26z"],
  trio: [300, 115.47, "M43.1 6.3Q50 2.3 56.9 6.3L93.1 27.2Q100 31.2 106.9 27.2L143.1 6.3Q150 2.3 156.9 6.3L193.1 27.2Q200 31.2 206.9 27.2L243.1 6.3Q250 2.3 256.9 6.3L291.1 26Q298 30 298 38L298 77.4Q298 85.4 291.1 89.4L256.9 109.2Q250 113.2 243.1 109.2L206.9 88.3Q200 84.3 193.1 88.3L156.9 109.2Q150 113.2 143.1 109.2L106.9 88.3Q100 84.3 93.1 88.3L56.9 109.2Q50 113.2 43.1 109.2L8.9 89.4Q2 85.4 2 77.4L2 38Q2 30 8.9 26z"],
  cinco: [300, 202.07, "M43.1 6.3Q50 2.3 56.9 6.3L93.1 27.2Q100 31.2 106.9 27.2L143.1 6.3Q150 2.3 156.9 6.3L193.1 27.2Q200 31.2 206.9 27.2L243.1 6.3Q250 2.3 256.9 6.3L291.1 26Q298 30 298 38L298 77.4Q298 85.4 291.1 89.4L254.9 110.3Q248 114.3 248 122.3L248 164Q248 172 241.1 176L206.9 195.8Q200 199.8 193.1 195.8L156.9 174.9Q150 170.9 143.1 174.9L106.9 195.8Q100 199.8 93.1 195.8L58.9 176Q52 172 52 164L52 122.3Q52 114.3 45.1 110.3L8.9 89.4Q2 85.4 2 77.4L2 38Q2 30 8.9 26z"],
  flor: [300, 288.68, "M93.1 6.3Q100 2.3 106.9 6.3L143.1 27.2Q150 31.2 156.9 27.2L193.1 6.3Q200 2.3 206.9 6.3L241.1 26Q248 30 248 38L248 79.8Q248 87.8 254.9 91.8L291.1 112.6Q298 116.6 298 124.6L298 164.1Q298 172.1 291.1 176.1L254.9 196.9Q248 200.9 248 208.9L248 250.7Q248 258.7 241.1 262.7L206.9 282.4Q200 286.4 193.1 282.4L156.9 261.5Q150 257.5 143.1 261.5L106.9 282.4Q100 286.4 93.1 282.4L58.9 262.7Q52 258.7 52 250.7L52 208.9Q52 200.9 45.1 196.9L8.9 176.1Q2 172.1 2 164.1L2 124.6Q2 116.6 8.9 112.6L45.1 91.8Q52 87.8 52 79.8L52 38Q52 30 58.9 26z"],
} as const;

export const Forma = ({ de, className = "", children }: { de: keyof typeof FORMAS; className?: string; children?: ReactNode }) => (
  <svg viewBox={`0 0 ${FORMAS[de][0]} ${FORMAS[de][1]}`} aria-hidden className={`forma ${className}`}><path d={FORMAS[de][2]} />{children}</svg>
);

/** Cor (`mel`, `bronze` ou nenhuma) e lugar na malha vêm no className. Com `para`, o favo inteiro vira link; com `ao`, botão. */
export function Favo({ para, ao, parado, forma = <Forma de="favo" />, className = "", style, children }: { para?: string; ao?: () => void; parado?: boolean; style?: CSSProperties; forma?: ReactNode; className?: string; children?: ReactNode }) {
  const dentro = <>{forma}{children && <span>{children}</span>}</>;
  if (ao) return <li className="contents"><button type="button" style={style} aria-disabled={parado} onClick={parado ? undefined : ao} className={`favo ${className}`}>{dentro}</button></li>;
  return para ? <li className="contents"><Link to={para} style={style} className={`favo ${className}`}>{dentro}</Link></li> : <li aria-hidden={!children} style={style} className={`favo ${className}`}>{dentro}</li>;
}

/** O brilho do mel. Cada desenho tem o seu, porque o de um desenho escondido não pinta nos outros. */
const Mel = ({ id }: { id: string }) => <linearGradient id={id} x2=".3" y2="1"><stop stopColor="var(--luz)" /><stop offset=".45" stopColor="var(--color-ambar)" /><stop offset="1" stopColor="var(--sombra)" /></linearGradient>;
/** A flor de sete favos com a abelha pousada. O vite.config.ts também a põe no index.html, para a abelha se montar antes de o programa chegar. */
export const Flor = ({ baixa, children }: { /** No celular e no tablet, só uma ou duas fileiras de favos, sem a abelha: sobra tela para o que vem embaixo. */ baixa?: "trio" | "cinco"; children?: ReactNode }) => (
  <section className={`favo mel flor col-span-6 col-start-5 row-start-1 ${baixa === "cinco" ? "row-end-3 lg:row-end-4" : baixa ? "lg:row-end-4" : "row-end-4"}`}>
    {baixa && <Forma de={baixa} className="baixo lg:hidden"><Mel id="mel-baixo" /></Forma>}
    <Forma de="flor" className={baixa ? "max-lg:hidden" : ""}>
      <Mel id="mel" />
    </Forma>
    <Abelha className={`pousada ${baixa ? "max-lg:hidden" : ""}`} />
    <div className="px-[14%] text-center">{children}</div>
  </section>
);
