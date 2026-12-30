import { Button } from "glisse";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { avalia } from "../motor/carteira.ts";
import { AREAS } from "./areas.ts";
import { useCarteiras } from "./carteiras.ts";
import { Favo, Flor, Forma } from "./Colmeia.tsx";
import { Registro } from "./Registro.tsx";
import { Resumo } from "./Resumo.tsx";
import { Dinheiro, Icone, type NomeDoIcone, Resultado, tamanho } from "./ui.tsx";

/** O lugar de cada favo na malha: embaixo da flor no celular, dos dois lados dela no computador. */
const LUGARES = [
  "col-start-5 row-start-4 lg:col-start-2 lg:row-start-1 bronze",
  "col-start-7 row-start-4 lg:col-start-2 lg:row-start-3",
  "col-start-9 row-start-4 lg:col-start-10 lg:row-start-1",
  "col-start-6 row-start-5 col-span-4 lg:col-start-10 lg:row-start-3 bronze *:last:flex-row",
];
const VAZIOS = ["col-start-3 row-start-2", "col-start-11 row-start-2", "col-start-10 row-start-5 lg:hidden", "col-start-1 row-start-2 max-lg:hidden", "col-start-13 row-start-2 max-lg:hidden"];

const doLugar = (i: number) => ({ className: `lg:col-span-4 lg:*:last:flex-row lg:*:last:gap-4 lg:*:last:text-left ${LUGARES[i]}`, forma: i === 3 ? <Forma de="par" /> : <><Forma de="favo" className="lg:hidden" /><Forma de="par" className="max-lg:hidden" /></> });
const Vazios = () => VAZIOS.map((lugar) => <Favo key={lugar} className={`vazio ${lugar}`} />);

type Lado = { nome: string; icone: NomeDoIcone | ReactNode; frase: string; para?: string; ao?: () => void; parado?: boolean };
/** Os quatro favos em volta da flor. Só no computador cabe a frase de cada um. */
export const Lados = ({ itens, className = "contents" }: { itens: Lado[]; className?: string }) => (
  <ul className={className}>
    {itens.map(({ nome, icone, frase, ...acao }, i) => (
      <Favo key={nome} {...acao} {...doLugar(i)}>
        {typeof icone === "string" ? <Icone nome={icone as NomeDoIcone} className={i === 3 ? "size-9 lg:size-11" : "size-[min(1.75rem,var(--c)*0.29)] lg:size-11"} /> : icone}
        <span className="text-[min(1.125rem,var(--c)*0.15)] leading-tight font-bold lg:text-xl">{nome}<small className="mt-1 block text-[0.9375rem] leading-snug font-normal text-balance max-xl:hidden [@media(max-height:42rem)]:hidden">{frase}</small></span>
      </Favo>
    ))}
    <Vazios />
  </ul>
);

/** Tela sem conteúdo: a colmeia do início, com o recado na flor e os favos em volta vazios. */
export const TelaVazia = ({ titulo, children, className = "" }: { titulo: string; children: ReactNode; className?: string }) => (
  <div className={`malha colmeia inicio ${className}`}>
    <Flor>
      <h1 className="text-[min(1.75rem,var(--c)*0.26)]! lg:text-4xl!">{titulo}</h1>
      <div className="mx-auto mt-2 max-w-[min(20rem,var(--c)*1.8)] text-[min(1.0625rem,3.7vw)] leading-snug text-balance">{children}</div>
    </Flor>
    <ul aria-hidden className="contents">
      {LUGARES.map((lugar, i) => <Favo key={lugar} forma={doLugar(i).forma} className={`vazio lg:col-span-4 ${lugar}`} />)}
      <Vazios />
    </ul>
  </div>
);

export function Inicio() {
  const dados = useCarteiras(), pronto = dados && typeof dados === "object";
  const [registra, setRegistra] = useState(false), reais = pronto ? dados.carteiras.filter((k) => !k.simulada) : [], contas = pronto ? reais.map((k) => avalia(k.movimentacoes, dados.ativos)) : [];
  const [total, lucro, custo] = (["total", "lucro", "custo"] as const).map((qual) => contas.reduce((s, k) => s + k[qual], 0));
  return <>
    <div className="malha colmeia inicio">
      <Flor>
        <h1 className="text-[min(1.125rem,var(--c)*0.19)]! leading-tight! font-semibold! tracking-normal!">Seu patrimônio</h1>
        <p className={`my-1 leading-tight font-bold tracking-tight ${tamanho(total)}`}>{dados === "abrindo" ? <span role="status" aria-label="Abrindo">…</span> : dados === "falhou" ? "R$ …" : <Dinheiro valor={total} />}</p>
        {custo > 0 ? <p className="text-[min(1rem,3.7vw)]"><Resultado className="placa" lucro={lucro} custo={custo} /></p> : (
          <p className="mx-auto max-w-[min(17rem,var(--c)*1.8)] text-[min(1rem,3.7vw)] leading-snug text-balance">
            {dados === "falhou" ? "Não deu para abrir suas carteiras. Confira a internet." : dados === null ? <><Link to="/conta" className="font-semibold underline underline-offset-4">Entre na sua conta</Link> e registre o que você investe para ver o total aqui.</> : pronto && !total && (!dados.carteiras.length ? "Sua colmeia ainda está vazia. Crie uma carteira para começar." : contas.length ? "Registre o primeiro investimento para ver o total aqui." : "A carteira virtual não entra nesta soma.")}
          </p>
        )}
        {reais.length > 0 && <Button size="lg" variant="filled" tint="var(--color-noite)" className="mt-3 text-branco! max-[24rem]:px-3! max-[22rem]:[&_svg]:hidden" icon={<Icone nome="mais" />} onClick={() => setRegistra(true)}>Registrar investimento</Button>}
      </Flor>
      <h2 className="sr-only">Por onde começar</h2>
      <Lados itens={AREAS} />
    </div>
    {pronto && <Resumo {...dados} />}
    {pronto && registra && <Registro carteiras={[...reais, ...dados.carteiras.filter((k) => k.simulada)]} ativos={dados.ativos} fecha={() => setRegistra(false)} />}
  </>;
}
