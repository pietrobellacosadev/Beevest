import { Button, Dialog, Spinner } from "glisse";
import { type ReactNode, useState } from "react";
import { useNavigate } from "react-router";
import { Lista, Selo } from "./Area.tsx";
import { abreConta, type Conta as Dados, excluiConta, sair, useConta } from "./conta.ts";
import { Entrar } from "./Entrar.tsx";
import { TelaVazia } from "./Inicio.tsx";
import { Icone } from "./ui.tsx";

export function Conta() {
  const conta = useConta();
  if (conta === "abrindo") return <TelaVazia titulo="Minha conta" className="demora"><p role="status" className="flex items-center justify-center gap-2"><Spinner />Abrindo…</p></TelaVazia>;
  if (conta === "falhou") return (
    <TelaVazia titulo="Minha conta">
      <p role="alert">Não deu para abrir sua conta. Confira a internet.</p>
      <Button size="lg" variant="filled" tint="var(--color-noite)" className="mt-3 text-branco!" onClick={abreConta}>Tentar de novo</Button>
    </TelaVazia>
  );
  return conta ? <Dentro {...conta} /> : <Entrar />;
}

/** O painel âmbar, igual ao das outras áreas, com o resto da página ao lado. */
export const Moldura = ({ foto, children, lado }: { foto?: ReactNode; children: ReactNode; lado?: ReactNode }) => (
  <div className="malha area">
    <section className="painel painel-mel md:max-lg:col-span-2">
      {foto ?? <Selo icone="pessoa" className="w-16 lg:w-20 alto:w-32" />}
      <h1 className="mt-4 lg:mt-auto lg:pt-6 alto:text-6xl">Minha conta</h1>
      {children}
    </section>
    {lado}
  </div>
);

function Dentro({ nome, email, foto, criadaEm }: Dados) {
  const irPara = useNavigate();
  const [excluindo, setExcluindo] = useState(false);
  const [ocupado, setOcupado] = useState<"sair" | "excluir">();
  const [erro, setErro] = useState("");
  const faz = async (qual: "sair" | "excluir") => {
    setOcupado(qual);
    setErro("");
    try {
      await (qual === "sair" ? sair() : excluiConta());
      irPara(qual === "sair" ? "/conta" : "/conta?aviso=excluida", { replace: true });
    } catch (e) {
      setErro((e as Error).message);
      setExcluindo(false);
      setOcupado(undefined);
    }
  };
  return (
    <Moldura
      foto={foto ? <Retrato foto={foto} className="w-16 lg:w-20 alto:w-32" /> : undefined}
      lado={<>
        <section className="painel">
          <h2>O que guardamos</h2>
          <Lista itens={[
            foto || nome ? ["Nome, e-mail e foto", "pessoa", "Vêm do Google a cada entrada."] : ["Seu e-mail", "carta", "Para receber o código e entrar."],
            ["Seus acessos", "cadeado", "Cada um vale por 30 dias."],
            ["Data de criação", "calendario", new Date(criadaEm * 1000).toLocaleDateString("pt-BR", { dateStyle: "long" })],
          ]} />
        </section>
        <section className="painel">
          <h2>Sair ou excluir</h2>
          {erro && <p role="alert" className="mt-3 font-semibold">{erro}</p>}
          <div className="flex flex-1 flex-col divide-y divide-linha *:flex *:flex-1 *:flex-col *:items-start *:justify-center *:gap-3 *:py-5 *:last:pb-0">
            <div>
              <p className="leading-snug text-suave">Ao sair, sua conta continua guardada. É só entrar de novo.</p>
              <Button size="lg" loading={ocupado === "sair"} disabled={!!ocupado} icon={<Icone nome="sair" />} onClick={() => faz("sair")}>Sair deste aparelho</Button>
            </div>
            <div>
              <p className="leading-snug text-suave">Ao excluir, tudo o que guardamos sobre você é apagado.</p>
              <Button size="lg" disabled={!!ocupado} icon={<Icone nome="lixeira" />} onClick={() => setExcluindo(true)}>Excluir a conta</Button>
            </div>
          </div>
          <Dialog
            open={excluindo} onOpenChange={(abre) => ocupado || setExcluindo(abre)} title="Excluir sua conta?"
            description={`Seus dados no Beevest são apagados agora, em todos os aparelhos, e não dá para desfazer.${nome ? " Sua conta do Google continua como está." : ""}`}
            actions={<>
              <Button disabled={!!ocupado} onClick={() => setExcluindo(false)}>Cancelar</Button>
              <Button variant="filled" tint="var(--color-bronze)" className="text-branco!" loading={ocupado === "excluir"} onClick={() => faz("excluir")}>Excluir a conta</Button>
            </>}
          />
        </section>
      </>}
    >
      {nome && <p className="mt-3 text-xl leading-snug font-bold wrap-anywhere">{nome}</p>}
      <p className={`leading-snug wrap-anywhere ${nome ? "" : "mt-3 text-lg font-semibold"}`}>{email}</p>
    </Moldura>
  );
}

/** A foto no formato de um favo. Se ela não abrir, fica o desenho de uma pessoa. */
export function Retrato({ foto, className = "" }: { foto: string; className?: string }) {
  const [quebrada, setQuebrada] = useState(false);
  return quebrada ? <Icone nome="pessoa" className={className} /> : <img src={foto} alt="" referrerPolicy="no-referrer" onError={() => setQuebrada(true)} className={`retrato ${className}`} />;
}
