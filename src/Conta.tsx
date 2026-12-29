import { Button, Dialog, Spinner } from "glisse";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Flor } from "./Colmeia.tsx";
import { abreConta, type Conta as Dados, excluiConta, sair, trocaFoto, useConta, useEndereco } from "./conta.ts";
import { Entrar } from "./Entrar.tsx";
import { Lados, TelaVazia } from "./Inicio.tsx";
import { Icone } from "./ui.tsx";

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

function Dentro({ nome, email, foto, google, criadaEm }: Dados) {
  const mudaEndereco = useEndereco();
  const [excluindo, setExcluindo] = useState(false);
  const [ocupado, setOcupado] = useState<"sair" | "excluir" | "foto">();
  const [erro, setErro] = useState("");
  const arquivos = useRef<HTMLInputElement>(null);
  const faz = async (qual: "sair" | "excluir") => {
    setOcupado(qual);
    setErro("");
    try {
      await (qual === "sair" ? sair() : excluiConta(email));
      mudaEndereco(qual === "sair" ? "" : "?aviso=excluida");
    } catch (e) {
      setErro((e as Error).message);
      setExcluindo(false);
      setOcupado(undefined);
    }
  };
  const mudaFoto = async (arquivo: File) => {
    setOcupado("foto");
    setErro("");
    await trocaFoto(email, arquivo).catch((e: Error) => setErro(e.message));
    setOcupado(undefined);
  };
  const semFoto = <span className="retrato grid w-full place-items-center bg-noite text-ambar"><Icone nome="pessoa" className="w-1/2" /></span>;
  return (
    <div className="malha colmeia inicio">
      <Flor>
        <h1 tabIndex={-1} className="text-[min(1.125rem,var(--c)*0.15)]! leading-tight! font-semibold! tracking-normal! outline-none">Minha conta</h1>
        {/* Tocar na foto é um atalho: pelo teclado e pelo leitor de tela, quem troca é o favo. */}
        <label className="relative mx-auto my-[calc(var(--c)*0.05)] block w-[calc(var(--c)*0.72)] cursor-pointer transition-transform hover:scale-[1.03]">
          {foto ? <Retrato key={foto} foto={foto} className="w-full">{semFoto}</Retrato> : semFoto}
          <span className="absolute right-0 bottom-[8%] grid w-[34%] place-items-center rounded-full border-2 border-ambar bg-noite text-ambar *:size-3/5 *:my-[20%]">{ocupado === "foto" ? <Spinner /> : <Icone nome="camera" />}</span>
          <input ref={arquivos} type="file" hidden accept="image/*" disabled={!!ocupado} onChange={({ currentTarget: c }) => { const arquivo = c.files?.[0]; c.value = ""; if (arquivo) void mudaFoto(arquivo); }} />
        </label>
        {/* O recado toma o lugar do nome e do e-mail: compridos, os três juntos não cabem na flor. */}
        <div className="-mx-[12%] leading-snug wrap-anywhere">
          {erro ? <p role="alert" className="mx-auto max-w-[calc(var(--c)*1.9)] text-[min(1rem,var(--c)*0.13)] font-semibold">{erro}</p> : <>
            {nome && <p className={`mx-auto max-w-[calc(var(--c)*2)] leading-tight font-bold tracking-tight ${nome.length > 20 ? "text-[min(1.25rem,var(--c)*0.14)]" : "text-[min(1.75rem,var(--c)*0.21)]"}`}>{nome}</p>}
            <p className="mx-auto max-w-[calc(var(--c)*1.9)] text-[min(1.0625rem,var(--c)*0.115)]">{email}</p>
          </>}
        </div>
      </Flor>
      <Lados itens={[
        { nome: "Trocar a foto", icone: ocupado === "foto" ? <Spinner /> : "camera", frase: "Aparece só para você.", ao: () => arquivos.current?.click(), parado: !!ocupado },
        { nome: `Desde ${new Date(criadaEm * 1000).toLocaleDateString("pt-BR", { month: "short", year: "numeric" })}`, icone: "calendario", frase: "Cada entrada vale por 30 dias." },
        { nome: "Sair deste aparelho", icone: ocupado === "sair" ? <Spinner /> : "sair", frase: "Sua conta continua guardada.", ao: () => faz("sair"), parado: !!ocupado },
        { nome: "Excluir a conta", icone: "lixeira", frase: "Apaga nome, e-mail, foto e o resto.", ao: () => setExcluindo(true), parado: !!ocupado },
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
