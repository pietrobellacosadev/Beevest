import { Link, useNavigate } from "react-router";
import { SABER } from "../motor/saber.ts";
import { comeca, Texto } from "./BeeAI.tsx";
import { Pagina, Painel } from "./Pagina.tsx";

/** Os textos são do Beevest e valem sem a IA. Quem quer ir além leva o assunto para a conversa. */
export function Aprender() {
  const irPara = useNavigate();
  return (
    <Pagina titulo="Educação financeira" area="/beeai" frase="Os conceitos que aparecem no Beevest, explicados sem complicar.">
      {[...Map.groupBy(SABER, (a) => a.grupo)].map(([grupo, assuntos]) => (
        <Painel key={grupo} titulo={grupo}>
          <div className="mt-2 divide-y divide-linha">
            {assuntos.map((a) => (
              <details key={a.id} id={a.id} name="assunto" className="group">
                <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 py-2 leading-snug font-semibold [&::-webkit-details-marker]:hidden">{a.titulo}<span aria-hidden className="text-xl leading-none text-destaque transition-transform group-open:rotate-45">+</span></summary>
                <div className="pb-4 leading-snug"><Texto publico>{a.texto}</Texto>
                  <button type="button" className="mt-2 min-h-11 font-semibold text-destaque underline underline-offset-4" onClick={() => { comeca(`Tenho uma dúvida sobre ${a.titulo}: `); void irPara("/beeai/conversa"); }}>Perguntar à BeeAI</button></div>
              </details>
            ))}
          </div>
        </Painel>
      ))}
      <section className="painel xl:col-span-3"><p className="leading-snug text-suave">As regras de imposto e do FGC são as que valiam em dezembro de 2026. Antes de decidir, confira na <a href="https://www.gov.br/receitafederal" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4">Receita Federal</a> ou com um contador. Para ver as contas com os seus números, use os simuladores em <Link to="/planejar" className="font-semibold underline underline-offset-4">Planejar</Link>.</p></section>
    </Pagina>
  );
}
