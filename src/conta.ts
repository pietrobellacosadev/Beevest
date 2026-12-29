import { useSyncExternalStore } from "react";
import { useNavigate } from "react-router";

export type Conta = { nome: string | null; email: string; foto: string | null; google: boolean; criadaEm: number };
/** `null` é quem ainda não entrou. */
type Estado = Conta | null | "abrindo" | "falhou";

let estado: Estado = "abrindo";
const ouvintes = new Set<() => void>();
const muda = (novo: Estado) => ((estado = novo), ouvintes.forEach((f) => f()));

/** O erro já vem com o texto para mostrar. */
export async function pede(caminho: string, method = "GET", corpo?: object) {
  const arquivo = corpo instanceof Blob, headers = { ...(arquivo ? { "content-type": corpo.type || "application/pdf" } : corpo && { "content-type": "application/json" }), ...(estado && typeof estado === "object" && { conta: encodeURIComponent(estado.email) }) };
  const r = await fetch(caminho, { method, headers, ...(corpo && { body: arquivo ? corpo : JSON.stringify(corpo) }) })
    .catch(() => { throw new Error("O site não respondeu. Confira a internet e tente de novo.", { cause: "rede" }); });
  if (r.status === 401) abreConta(); // a entrada venceu ou agora é de outra conta: a tela passa a mostrar a que vale
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.erro ?? "Algo deu errado. Tente de novo.");
  return r;
}
export const enviaPdf = <T,>(tipo: string, pdf: Blob): Promise<T> => pede(`/api/beeai/documento?tipo=${tipo}`, "POST", pdf).then((r) => r.json());
const busca = () => pede("/api/conta").then((r) => r.json()).then(muda);
export function abreConta() {
  muda("abrindo");
  busca().catch(() => muda("falhou"));
}
abreConta();
addEventListener("pageshow", (e) => { if (e.persisted) abreConta(); }); // o botão Voltar devolve a página como estava antes de entrar

export const useConta = () => useSyncExternalStore((f) => (ouvintes.add(f), () => void ouvintes.delete(f)), () => estado);
/** Troca o endereço da conta só se a pessoa ainda estiver nela: a resposta pode chegar depois de ela ir para outra tela. */
export function useEndereco() {
  const irPara = useNavigate();
  return (aviso = "", state?: unknown) => { if (location.pathname.startsWith("/conta")) irPara(`/conta${aviso}`, { replace: true, state }); };
}
export const sair = () => pede("/api/sair", "POST").then(() => muda(null));
export const excluiConta = (email: string) => pede("/api/conta", "DELETE", { email }).then(() => muda(null));
export const trocaFoto = async (email: string, arquivo: File) => pede("/api/foto", "PUT", { email, foto: await encolhe(arquivo) }).then(busca);
/** Recorta o meio em um quadrado pequeno. Redesenhar também tira o que o celular grava na foto, como o lugar onde ela foi feita. */
async function encolhe(arquivo: File) {
  const imagem = await createImageBitmap(arquivo).catch(() => { throw new Error("Não deu para abrir essa foto. Tente com outra, em JPG ou PNG."); });
  const lado = Math.min(imagem.width, imagem.height), tela = document.createElement("canvas"), pincel = tela.getContext("2d")!;
  tela.width = tela.height = 256;
  pincel.fillStyle = "#fff"; // o fundo de um PNG transparente ficaria preto
  pincel.fillRect(0, 0, 256, 256);
  pincel.imageSmoothingQuality = "high";
  pincel.drawImage(imagem, (imagem.width - lado) / 2, (imagem.height - lado) / 2, lado, lado, 0, 0, 256, 256);
  imagem.close();
  return tela.toDataURL("image/jpeg", 0.85);
}
/** Sem o Resend, no computador de quem programa, o código vem na resposta. */
export type NoComputador = { codigo?: string };
/** Com `nova`, cadastra ou troca a senha; sem, confere a que já existe. Nos dois, a pessoa ainda confirma o código. */
export const pedeCodigo = async (quem: { email: string; senha: string; nome?: string; nova: boolean }): Promise<NoComputador> =>
  (await pede("/api/codigo", "POST", { ...quem, senha: await embaralha(quem.email, quem.senha) })).json();
export const pedeOutro = (): Promise<NoComputador> => pede("/api/codigo/outro", "POST").then((r) => r.json());
/** A senha não sai do aparelho: vai o resultado de 600 mil voltas de PBKDF2. Quem copiasse o banco pagaria essas voltas a cada palpite, e o Worker gratuito não teria tempo de fazê-las. Mudar qualquer valor aqui invalida todas as senhas. */
async function embaralha(email: string, senha: string) {
  const texto = new TextEncoder(), chave = await crypto.subtle.importKey("raw", texto.encode(senha.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: texto.encode(`beevest:${email.trim().toLowerCase()}`), iterations: 600_000 }, chave, 256);
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
}
export const entraComCodigo = (codigo: string) => pede("/api/entrar", "POST", { codigo }).then(abreConta);
