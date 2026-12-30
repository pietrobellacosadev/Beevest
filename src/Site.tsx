import { Button, Dialog, Glass, Menu } from "glisse";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useState } from "react";
import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from "react-router";
import { ABAS, Abas } from "./Abas.tsx";
import { Alertas, Sino } from "./Alertas.tsx";
import { Analise } from "./Analise.tsx";
import { AnaliseIA } from "./AnaliseIA.tsx";
import { comoInstalar, instalar, jaInstalado, useConvite } from "./aplicativo.ts";
import { Area } from "./Area.tsx";
import { Aprender } from "./Aprender.tsx";
import { AREAS } from "./areas.ts";
import { Ativo } from "./Ativo.tsx";
import { Flutuante, PaginaDaConversa } from "./BeeAI.tsx";
import { Calendario } from "./Calendario.tsx";
import { Carteira } from "./Carteira.tsx";
import { Carteiras } from "./Carteiras.tsx";
import { Comparar } from "./Comparar.tsx";
import { Conta, Retrato } from "./Conta.tsx";
import { abreConta, useConta } from "./conta.ts";
import { Cotacoes } from "./Cotacoes.tsx";
import { Dividendos } from "./Dividendos.tsx";
import { Indicadores } from "./Indicadores.tsx";
import { Inicio, TelaVazia } from "./Inicio.tsx";
import { Logo } from "./Logo.tsx";
import { Mapa } from "./Mapa.tsx";
import { Metas } from "./Metas.tsx";
import { Noticias, NoticiasDaCarteira } from "./Noticias.tsx";
import { Espera } from "./Pagina.tsx";
import { Documentos } from "./Documentos.tsx";
import { Oportunidades } from "./Oportunidades.tsx";
import { Periodo } from "./Periodo.tsx";
import { Riscos } from "./Riscos.tsx";
import { trocaPrivado, trocaTema, useEscuro, usePrivado } from "./preferencias.ts";
import { RendaFixa } from "./RendaFixa.tsx";
import { RendaPassiva } from "./RendaPassiva.tsx";
import { Replay } from "./Replay.tsx";
import { Resultados } from "./Resultados.tsx";
import { Score } from "./Score.tsx";
import { SeusDados } from "./SeusDados.tsx";
import { Simulador } from "./Simulador.tsx";
import { Icone } from "./ui.tsx";

/** A tela antiga sai para um lado e a nova entra pelo outro, na ordem das abas. */
const TELA = {
  entra: (lado: number) => ({ opacity: 0, x: lado * 48 }),
  fica: { opacity: 1, x: 0 },
  sai: (lado: number) => ({ opacity: 0, x: lado * -32, transition: { duration: 0.22, ease: "easeIn" as const } }),
};
const ordem = (tela: string) => { const i = ABAS.findIndex((a) => a.para === tela); const area = ABAS.findIndex((a) => a.para !== "/" && tela.startsWith(`${a.para}/`)); return i >= 0 ? i : area > 0 ? area + 0.5 : ABAS.length; }; // cada página fica logo depois da aba da área dela, e a conta, no fim

const TITULOS: Record<string, string> = { "/conta": "Minha conta", "/privacidade": "Privacidade", "/carteira/resultados": "Resultados", "/carteira/replay": "Replay", "/carteira/renda-fixa": "Renda fixa", "/carteira/dividendos": "Dividendos", "/carteira/score": "Score da carteira", "/planejar/calendario": "Calendário financeiro", "/planejar/metas": "Metas", "/beeai/conversa": "Conversa com a BeeAI", "/beeai/acoes": "Análise de ações", "/beeai/fiis": "Análise de FIIs", "/beeai/aprender": "Educação financeira", "/beeai/hoje": "Resumo diário", "/beeai/semana": "Relatório semanal", "/beeai/documentos": "Leitura de documentos", "/beeai/oportunidades": "Radar de oportunidades", "/beeai/riscos": "Radar de riscos", "/beeai/noticias": "Notícias da carteira", "/planejar/simulador": "Simulador de investimentos", "/planejar/renda-passiva": "Renda passiva", "/mercado/cotacoes": "Cotações", "/mercado/mapa": "Mapa de calor", "/mercado/indicadores": "Indicadores econômicos", "/mercado/ativo": "Análise de ativos", "/mercado/comparar": "Comparador", "/mercado/noticias": "Notícias", "/mercado/alertas": "Alertas de preço" };

export function Site() {
  const endereco = useLocation(), { pathname } = endereco;
  const [atual, setAtual] = useState({ pathname, lado: 0 });
  if (atual.pathname !== pathname) setAtual({ pathname, lado: Math.sign(ordem(pathname) - ordem(atual.pathname)) });
  useEffect(() => {
    const nome = TITULOS[pathname] ?? AREAS.find((a) => a.para === pathname)?.nome;
    document.title = nome ? `${nome} · Beevest` : "Beevest";
  }, [pathname]);
  return (
    <div className="min-h-dvh overflow-clip pb-28 md:pb-12">
      {/* No celular quem navega são as abas de baixo: a logo sai da tela ao rolar e só os botões da direita acompanham. */}
      <header className="inset-x-0 top-0 z-30 max-md:absolute md:fixed">
        <div aria-hidden className="absolute -inset-x-1 -top-1 bottom-0 -z-10 border-b border-linha max-md:hidden"><Glass className="barra size-full" /></div>
        <div className="mx-auto flex h-20 max-w-7xl items-center gap-4 px-4 md:h-18 md:px-8 lg:gap-10">
          <Link to="/" aria-label="Beevest, início"><Logo className="h-[min(2.75rem,14vw)]" /></Link>
          <Abas className="relative max-md:hidden" />
          <div className="ml-auto flex items-center gap-2 max-md:fixed max-md:top-[max(1.125rem,env(safe-area-inset-top))] max-md:right-4"><Sino /><Privacidade /><Opcoes /></div>
        </div>
      </header>
      <Abas embaixo className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-30 -translate-x-1/2 md:hidden" />
      <AnimatePresence mode="wait" initial={false} custom={atual.lado} onExitComplete={() => scrollTo(0, 0)}>
        <m.main key={pathname} className="isolate" custom={atual.lado} variants={TELA} initial="entra" animate="fica" exit="sai">
          {/* Com o endereço dela, a tela que sai não muda enquanto some. */}
          <Routes location={endereco}>
            <Route index element={<Inicio />} />
            <Route path="/carteira" element={<Carteiras />} />
            <Route path="/carteira/resultados" element={<Resultados />} />
            <Route path="/carteira/replay" element={<Replay />} />
            <Route path="/carteira/renda-fixa" element={<RendaFixa />} />
            <Route path="/carteira/dividendos" element={<Dividendos />} />
            <Route path="/carteira/score" element={<Score />} />
            <Route path="/carteira/:id" element={<Carteira />} />
            {AREAS.filter((a) => a.para !== "/carteira").map((a) => <Route key={a.para} path={a.para} element={<Area {...a} />} />)}
            <Route element={<SoComConta />}>
              <Route path="/mercado/cotacoes" element={<Cotacoes />} />
              <Route path="/mercado/mapa" element={<Mapa />} />
              <Route path="/mercado/indicadores" element={<Indicadores />} />
              <Route path="/mercado/ativo" element={<Analise />} />
              <Route path="/mercado/ativo/*" element={<Ativo />} />
              <Route path="/mercado/comparar" element={<Comparar />} />
              <Route path="/mercado/noticias" element={<Noticias />} />
              <Route path="/mercado/alertas" element={<Alertas />} />
              <Route path="/beeai/conversa" element={<PaginaDaConversa />} />
              <Route path="/beeai/hoje" element={<Periodo qual="dia" />} />
              <Route path="/beeai/semana" element={<Periodo qual="semana" />} />
              <Route path="/beeai/documentos" element={<Documentos />} />
              <Route path="/beeai/oportunidades" element={<Oportunidades />} />
              <Route path="/beeai/riscos" element={<Riscos />} />
              <Route path="/beeai/noticias" element={<NoticiasDaCarteira />} />
              <Route path="/beeai/acoes" element={<AnaliseIA tipo="acao" />} />
              <Route path="/beeai/fiis" element={<AnaliseIA key="fii" tipo="fii" />} />
              <Route path="/planejar/metas" element={<Metas />} />
              <Route path="/planejar/simulador" element={<Simulador />} />
              <Route path="/planejar/renda-passiva" element={<RendaPassiva />} />
              <Route path="/planejar/calendario" element={<Calendario />} />
            </Route>
            <Route path="/beeai/aprender" element={<Aprender />} />
            <Route path="/conta" element={<Conta />} />
            <Route path="/privacidade" element={<SeusDados />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </m.main>
      </AnimatePresence>
      <Flutuante />
    </div>
  );
}

/** As páginas que precisam de dados pedem para entrar antes. */
function SoComConta() {
  const conta = useConta(), { pathname } = useLocation();
  if (conta && typeof conta === "object") return <Outlet />;
  return (
    <TelaVazia titulo={TITULOS[pathname] ?? "Beevest"}>
      {conta === null ? <p><Link to="/conta" className="font-semibold underline underline-offset-4">Entre na sua conta</Link> para abrir esta página.</p> : <Espera erro={conta === "falhou" ? "Não deu para abrir. Confira a internet." : ""} refaz={abreConta} />}
    </TelaVazia>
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
        { label: conta === null ? "Entrar" : "Minha conta", icon: <Icone nome="pessoa" />, onSelect: () => irPara("/conta") },
        { label: escuro ? "Modo claro" : "Modo escuro", icon: <Icone nome={escuro ? "sol" : "lua"} />, onSelect: trocaTema },
        ...(jaInstalado ? [] : [{ label: "Instalar o app", icon: <Icone nome="baixar" />, onSelect: () => (convite ? instalar() : setAjuda(true)) }]),
        { label: "Privacidade", icon: <Icone nome="cadeado" />, onSelect: () => irPara("/privacidade") },
      ]} />
      <Dialog open={ajuda} onOpenChange={setAjuda} title="Instalar o app" description={comoInstalar} actions={<Button variant="filled" className="text-noite!" onClick={() => setAjuda(false)}>Entendi</Button>} />
    </>
  );
}
