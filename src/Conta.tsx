import { Button, Dialog, Spinner } from "glisse";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Flor } from "./Colmeia.tsx";
import { abreConta, type Conta as Dados, excluiConta, sair, useConta } from "./conta.ts";
import { Entrar } from "./Entrar.tsx";
import { Lados, TelaVazia } from "./Inicio.tsx";

export function Conta() {
  const conta = useConta();
  const dentro = typeof conta === "object" ? !!conta : undefined, antes = useRef(dentro);
  // Entrar, sair e excluir trocam a tela sem mudar de página: volta ao topo, com o foco no título para o leitor de tela anunciar.
  useLayoutEffect(() => {
    if (dentro === undefined) return;
    if (antes.current !== undefined && antes.current !== dentro) {
      scrollTo(0, 0);
      document.querySelector("h1")?.focus({ preventScroll: true });
    }
    antes.current = dentro;
  }, [dentro]);
  if (conta === "abrindo") return <TelaVazia titulo="Minha conta" className="demora"><p role="status" className="flex items-center justify-center gap-2"><Spinner />Abrindo…</p></TelaVazia>;
  if (conta === "falhou") return (
    <TelaVazia titulo="Minha conta">
      <p role="alert">Não deu para abrir sua conta. Confira a internet.</p>
      <Button size="lg" variant="filled" tint="var(--color-noite)" className="mt-3 text-branco!" onClick={abreConta}>Tentar de novo</Button>
    </TelaVazia>
  );
  return conta ? <Dentro {...conta} /> : <Entrar />;
}

function Dentro({ nome, email, foto, criadaEm }: Dados) {
  const google = !!(nome || foto); // quem entra pelo código só tem o e-mail
  const irPara = useNavigate();
  const [excluindo, setExcluindo] = useState(false);
  const [ocupado, setOcupado] = useState<"sair" | "excluir">();
  const [erro, setErro] = useState("");
  const faz = async (qual: "sair" | "excluir") => {
    setOcupado(qual);
    setErro("");
    try {
      await (qual === "sair" ? sair() : excluiConta(email));
      irPara(qual === "sair" ? "/conta" : "/conta?aviso=excluida", { replace: true });
    } catch (e) {
      setErro((e as Error).message);
      setExcluindo(false);
      setOcupado(undefined);
    }
  };
  return (
    <div className="malha colmeia inicio">
      <Flor>
        {foto && <Retrato key={foto} foto={foto} className="mx-auto mb-2 w-[min(4rem,var(--c)*0.4)]" />}
        <h1 tabIndex={-1} className="text-[min(1.75rem,var(--c)*0.24)]! outline-none lg:text-4xl!">Minha conta</h1>
        <div className="mx-auto mt-1 max-w-[min(22rem,var(--c)*1.85)] text-[min(1.0625rem,3.7vw)] leading-snug wrap-anywhere">
          {/* O recado toma o lugar do nome e do e-mail: compridos, os três juntos não cabem na flor. */}
          {erro ? <p role="alert" className="font-semibold">{erro}</p> : <>{nome && <p className="font-bold">{nome}</p>}<p>{email}</p></>}
        </div>
      </Flor>
      <Lados itens={[
        { nome: "Sair deste aparelho", icone: ocupado === "sair" ? <Spinner /> : "sair", frase: "Sua conta continua guardada.", ao: () => faz("sair"), parado: !!ocupado },
        { nome: `Desde ${new Date(criadaEm * 1000).toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" })}`, icone: "calendario", frase: "Cada entrada vale por 30 dias." },
        google ? { nome: "Dados do Google", icone: "pessoa", frase: "Guardamos nome, e-mail e foto." } : { nome: "Guardamos só o e-mail", icone: "carta", frase: "Nem nome, nem foto, nem senha." },
        { nome: "Excluir a conta", icone: "lixeira", frase: "Apaga tudo o que guardamos.", ao: () => setExcluindo(true), parado: !!ocupado },
      ]} />
      <Dialog
        open={excluindo} onOpenChange={(abre) => ocupado || setExcluindo(abre)} title="Excluir sua conta?"
        description={`Seus dados no Beevest são apagados agora, em todos os aparelhos, e não dá para desfazer.${google ? " Sua conta do Google continua como está." : ""}`}
        actions={<>
          <Button disabled={!!ocupado} onClick={() => setExcluindo(false)}>Cancelar</Button>
          <Button variant="filled" tint="var(--color-bronze)" className="text-branco!" loading={ocupado === "excluir"} onClick={() => faz("excluir")}>Excluir a conta</Button>
        </>}
      />
    </div>
  );
}

/** A foto no formato de um favo. Se ela não abrir, fica o que vier dentro. */
export function Retrato({ foto, className, children }: { foto: string; className: string; children?: ReactNode }) {
  const [quebrada, setQuebrada] = useState(false);
  return quebrada ? children : <img src={foto} alt="" referrerPolicy="no-referrer" onError={() => setQuebrada(true)} className={`retrato ${className}`} />;
}
