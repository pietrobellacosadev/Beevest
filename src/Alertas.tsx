import { Button } from "glisse";
import { type FormEvent, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { type Ativo, diaBr, nomeDe, numero } from "../motor/carteira.ts";
import { doAtivo } from "./areas.ts";
import { Opcoes } from "./Carteira.tsx";
import { useEstas } from "./Cotacoes.tsx";
import { loja } from "./loja.ts";
import { EscolheAtivo } from "./Movimento.tsx";
import { Espera, Fichas, Pagina, Painel } from "./Pagina.tsx";
import { CAMPO, DeQuinze, Erro, Icone, porcento, preco, taxa, useAcao } from "./ui.tsx";

export type Alerta = { id: number; codigo: string; acima: number; valor: number; email: number; data: string | null; preco: number | null; salto: number; parado: number | null; visto: number; nome: string | null; tipo: string | null; agora: number | null; quando: string | null };
export const alertas = loja<Alerta[]>("/api/alertas");
const chama = (a: Alerta) => (a.tipo === "tesouro" ? a.nome! : a.codigo);

export function Alertas() {
  const dados = alertas.use(), lista = Array.isArray(dados) ? dados : undefined;
  const [novos, setNovos] = useState<number[]>([]); // continuam em destaque nesta visita, mesmo já vistos
  const porVer = lista?.filter((a) => a.data && !a.visto).map((a) => a.id).join() ?? "";
  useEffect(() => { if (porVer) { setNovos((n) => [...n, ...porVer.split(",").map(Number)]); alertas.grava("/vistos", "PUT").catch(() => {}); } }, [porVer]);
  const abertos = lista?.filter((a) => !a.data) ?? [], chegaram = lista?.filter((a) => a.data) ?? [];
  return (
    <Pagina titulo="Alertas de preço" area="/mercado" frase="Escolha um valor e o Beevest avisa quando o ativo chegar nele. Vale o preço de fechamento, conferido depois de cada pregão, e não o que acontece durante o dia.">
      {!lista ? <section className="painel xl:col-span-3"><Espera erro={dados === "falhou" ? "Não deu para abrir seus alertas. Confira a internet." : ""} refaz={alertas.abre} /></section> : <>
        <Novo />
        <Painel titulo="Esperando" className="xl:col-span-2">
          {abertos.length ? <DeQuinze itens={abertos} className="divide-y divide-linha">{(a) => (
            <li key={a.id} className="flex items-center gap-3 py-3">
              <Marca a={a} />
              <div className="min-w-0 flex-1"><h3 className="leading-tight font-bold"><Link to={doAtivo(a.codigo)}>{chama(a)}</Link></h3><p className="leading-snug">Quando {a.acima ? "subir" : "cair"} até <b className="whitespace-nowrap">{preco(a.valor)}</b></p>
                <p className="text-[0.9375rem] leading-snug text-suave">{a.parado ? <>Sem preço novo desde {diaBr(a.quando!)}: este alerta não vai chegar</> : a.agora ? <>Fechou em {preco(a.agora)} em {diaBr(a.quando!)}, a {taxa(Math.abs(a.valor / a.agora - 1) * 100, 1)} de distância</> : "Sem preço agora"}{a.email ? " · Também por e-mail" : ""}</p></div>
              <Exclui a={a} />
            </li>)}</DeQuinze> : <p className="py-6 text-suave">Nenhum alerta esperando.</p>}
        </Painel>
        {chegaram.length > 0 && <Painel titulo="Já chegaram" className="xl:col-span-3">
          <DeQuinze itens={chegaram} className="divide-y divide-linha">{(a) => (
            <li key={a.id} className="flex items-center gap-3 py-3">
              <Marca a={a} />
              <div className="min-w-0 flex-1"><h3 className="leading-tight font-bold"><Link to={doAtivo(a.codigo)}>{chama(a)}</Link>{novos.includes(a.id) && <span className="ml-2 rounded-full bg-ambar px-2.5 py-0.5 text-sm text-noite">Novo</span>}</h3><p className="leading-snug">{a.acima ? "Subiu" : "Caiu"} até {preco(a.valor)}: fechou em <b className="whitespace-nowrap">{preco(a.preco!)}</b> em {diaBr(a.data!)}</p>{!!a.salto && <p className="text-[0.9375rem] leading-snug text-suave">É uma mudança grande demais para um dia: pode ser um desdobramento ou grupamento. Confira e, se for, crie outro alerta.</p>}</div>
              <Exclui a={a} />
            </li>)}</DeQuinze>
        </Painel>}
      </>}
    </Pagina>
  );
}
const Marca = ({ a }: { a: Alerta }) => <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ambar/15 text-destaque"><Icone nome={a.acima ? "sobe" : "desce"} /></span>;
const Exclui = ({ a }: { a: Alerta }) => <Opcoes nome={`alerta de ${chama(a)} em ${preco(a.valor)}`} itens={[{ label: "Excluir", icon: <Icone nome="lixeira" />, onSelect: () => void alertas.grava(`/${a.id}`, "DELETE").catch((e: Error) => alert(e.message)) }]} />;

function Novo() {
  const [busca] = useSearchParams(), pedido = busca.get("ativo") ?? "", { dados } = useEstas(pedido ? [pedido] : []);
  const veio = dados?.find((d) => d.codigo === pedido);
  return <Formulario key={veio?.codigo} inicial={veio} />;
}
function Formulario({ inicial }: { inicial?: Ativo }) {
  const [vez, setVez] = useState(0), [ativo, setAtivo] = useState(inicial), [quando, setQuando] = useState<"desce" | "sobe">("desce"), [texto, setTexto] = useState(""), [email, setEmail] = useState(true), [salvo, setSalvo] = useState(""), { ocupado, erro, tenta } = useAcao();
  const valor = numero(texto), muda = ativo && valor ? valor / ativo.valor - 1 : undefined;
  const envia = (e: FormEvent) => {
    e.preventDefault();
    setSalvo("");
    void tenta(async () => {
      if (!ativo) throw new Error("Escolha um ativo da lista.");
      if (!valor) throw new Error("Confira o valor.");
      await alertas.grava("", "POST", { codigo: ativo.codigo, acima: quando === "sobe", valor, email });
      setSalvo(`Pronto: você será avisado quando ${nomeDe(ativo)} chegar a ${preco(valor)}.`);
      setAtivo(undefined); setTexto(""); setVez((v) => v + 1);
    });
  };
  return (
    <Painel titulo="Novo alerta">
      <form onSubmit={envia} className="mt-3 flex flex-col gap-4">
        <EscolheAtivo key={vez} ativo={ativo} aoMudar={setAtivo} />
        {ativo && <p className="-mt-2 text-[0.9375rem] leading-snug text-suave">Fechou em {preco(ativo.valor)} em {diaBr(ativo.data)}.</p>}
        <Fichas nome="Avisar quando o preço" valor={quando} opcoes={[["desce", "Cair até"], ["sobe", "Subir até"]]} aoMudar={setQuando} />
        <label className="grid gap-1 font-semibold">Valor<input inputMode="decimal" autoComplete="off" required placeholder="0,00" value={texto} onChange={(e) => setTexto(e.target.value)} className={CAMPO} /></label>
        {muda !== undefined && <p className="-mt-2 text-[0.9375rem] leading-snug text-suave">{porcento(muda)} em relação ao último fechamento.</p>}
        <label className="flex min-h-11 items-center gap-3 leading-snug"><input type="checkbox" className="size-5 accent-ambar" checked={email} onChange={(e) => setEmail(e.target.checked)} />Avisar também por e-mail</label>
        <Erro>{erro}</Erro>
        <p role="status" className={salvo ? "leading-snug" : "sr-only"}>{salvo}</p>
        <Button type="submit" variant="filled" size="lg" className="text-noite!" loading={ocupado}>Criar alerta</Button>
      </form>
    </Painel>
  );
}

/** Aparece no topo do site só quando um alerta chegou e a pessoa ainda não viu. */
export function Sino() {
  const dados = alertas.use(), n = Array.isArray(dados) ? dados.filter((a) => a.data && !a.visto).length : 0;
  return n > 0 && <Link to="/mercado/alertas" aria-label={n === 1 ? "1 alerta de preço chegou" : `${n} alertas de preço chegaram`} title="Alertas de preço" className="relative grid size-11 place-items-center rounded-full bg-ambar text-noite"><Icone nome="sino" /><span aria-hidden className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-tinta px-1 text-xs leading-5 font-bold text-fundo">{n}</span></Link>;
}
