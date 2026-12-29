import { Link } from "react-router";
import { AREAS } from "./areas.ts";
import { Colmeia, Favo } from "./Colmeia.tsx";
import { Abelha } from "./Logo.tsx";
import { Dinheiro, Icone } from "./ui.tsx";

export const Inicio = () => (
  <div className="pagina">
    <section className="grid items-center gap-x-10 gap-y-6 md:grid-cols-[1fr_auto]">
      <div className="max-md:text-center">
        <h1 className="text-lg! font-medium! text-suave!">Seu patrimônio</h1>
        <p className="mt-1 text-5xl font-bold tracking-tight sm:text-6xl"><Dinheiro valor={0} /></p>
        <p className="mt-4 max-w-md text-lg text-suave max-md:mx-auto">Sua colmeia ainda está vazia. Quando o cadastro de investimentos ficar pronto, o total aparece aqui.</p>
      </div>
      <Abelha className="monta mx-auto w-44 max-md:order-first md:w-64" />
    </section>
    <h2 className="mt-12 mb-5">Por onde começar</h2>
    <Colmeia>
      {AREAS.map(({ para, nome, icone }) => (
        <Favo key={para}>
          <Link to={para} className="grid place-content-center justify-items-center gap-2 text-lg"><Icone nome={icone} className="size-8 text-destaque" />{nome}</Link>
        </Favo>
      ))}
    </Colmeia>
  </div>
);
