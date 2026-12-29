import { Button, Dialog, Glass, Menu, TabBar } from "glisse";
import * as m from "motion/react-m";
import { type ComponentProps, useEffect, useLayoutEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { comoInstalar, instalar, jaInstalado, useConvite } from "./aplicativo.ts";
import { AREAS } from "./areas.ts";
import { Retrato } from "./Conta.tsx";
import { useConta } from "./conta.ts";
import { Logo } from "./Logo.tsx";
import { trocaPrivado, trocaTema, useEscuro, usePrivado } from "./preferencias.ts";
import { Icone } from "./ui.tsx";

const Aba = ({ href, ...resto }: ComponentProps<"a">) => <Link to={href!} {...resto} />;
const ABAS = [{ para: "/", nome: "Início", icone: "inicio" as const }, ...AREAS];

export function Site() {
  const { pathname, key } = useLocation(); // na primeira página aberta, `key` é "default"
  useLayoutEffect(() => { scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    const nome = pathname === "/conta" ? "Minha conta" : AREAS.find((a) => a.para === pathname)?.nome;
    document.title = nome ? `${nome} · Beevest` : "Beevest";
  }, [pathname]);
  return (
    <div className="min-h-dvh overflow-clip pb-28 md:pb-12">
      {/* No celular quem navega são as abas de baixo: a logo sai da tela ao rolar e só os botões da direita acompanham. */}
      <header className="inset-x-0 top-0 z-30 max-md:absolute md:fixed">
        <div aria-hidden className="absolute -inset-x-1 -top-1 bottom-0 -z-10 border-b border-linha max-md:hidden"><Glass className="barra size-full" /></div>
        <div className="mx-auto flex h-20 max-w-7xl items-center gap-4 px-4 md:h-18 md:px-8 lg:gap-10">
          <Link to="/" aria-label="Beevest, início"><Logo className="h-[min(2.75rem,14vw)]" /></Link>
          <nav aria-label="Principal" className="flex flex-1 gap-1 max-md:hidden">
            {ABAS.map(({ para, nome }) => (
              <NavLink key={para} to={para} end className="relative rounded-full px-3 py-2 font-medium text-suave transition-colors lg:px-4 hover:text-tinta aria-[current]:font-semibold aria-[current]:text-tinta">
                {({ isActive }) => <>{isActive && <span className="absolute inset-x-3 bottom-0.5 h-1 rounded-full bg-ambar lg:inset-x-4" />}{nome}</>}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2 max-md:fixed max-md:top-[max(1.125rem,env(safe-area-inset-top))] max-md:right-4"><Privacidade /><Opcoes /></div>
        </div>
      </header>
      <nav aria-label="Principal" className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex justify-center *:pointer-events-auto md:hidden">
        <TabBar items={ABAS.map(({ para, nome, icone }) => ({ value: para, label: nome, href: para, icon: <Icone nome={icone} /> }))} value={pathname} link={Aba} />
      </nav>
      <m.main className="isolate" key={pathname} initial={key !== "default" && { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}><Outlet /></m.main>
    </div>
  );
}

function Privacidade() {
  const privado = usePrivado();
  return <Button size="lg" aria-label="Esconder valores" aria-pressed={privado} title={privado ? "Mostrar valores" : "Esconder valores"} onClick={trocaPrivado} icon={<Icone nome={privado ? "olhoFechado" : "olho"} />} />;
}

function Opcoes() {
  const escuro = useEscuro();
  const convite = useConvite();
  const conta = useConta();
  const irPara = useNavigate();
  const foto = conta && typeof conta === "object" && conta.foto;
  const [ajuda, setAjuda] = useState(false);
  return (
    <>
      <Menu className="opcoes" align="end" aria-label="Conta e opções" icon={foto ? <Retrato key={foto} foto={foto} className="size-7"><Icone nome="pessoa" /></Retrato> : <Icone nome="pessoa" />} items={[
        { label: conta === null ? "Entrar ou criar conta" : "Minha conta", icon: <Icone nome="pessoa" />, onSelect: () => irPara("/conta") },
        { label: escuro ? "Modo claro" : "Modo escuro", icon: <Icone nome={escuro ? "sol" : "lua"} />, onSelect: trocaTema },
        ...(jaInstalado ? [] : [{ label: "Instalar o app", icon: <Icone nome="baixar" />, onSelect: () => (convite ? instalar() : setAjuda(true)) }]),
      ]} />
      <Dialog open={ajuda} onOpenChange={setAjuda} title="Instalar o app" description={comoInstalar} actions={<Button variant="filled" className="text-noite!" onClick={() => setAjuda(false)}>Entendi</Button>} />
    </>
  );
}
