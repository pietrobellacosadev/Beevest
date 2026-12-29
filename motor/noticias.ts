const limpa = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Como a imprensa chama as empresas mais citadas, quando não é pelo nome que está na B3. Aqui as maiúsculas contam: "Vale" é a empresa, e "vale" é outra coisa. */
const APELIDOS: Record<string, string> = {
  ABEV: "Ambev", ALOS: "Allos", ASAI: "Assai", AURE: "Auren", AXIA: "Axia|Eletrobras", AZUL: "Azul", B3SA: "B3", BBAS: "Banco do Brasil|BB", BBDC: "Bradesco", BBSE: "BB Seguridade", BPAC: "BTG(?: Pactual)?", BRAV: "Brava", CMIG: "Cemig", CMIN: "CSN Mineracao",
  CPLE: "Copel", CSAN: "Cosan", CSNA: "CSN", CXSE: "Caixa Seguridade", EGIE: "Engie", ELET: "Eletrobras|Axia", EMBJ: "Embraer", EMBR: "Embraer", ENGI: "Energisa", GGBR: "Gerdau", GOAU: "Gerdau", HAPV: "Hapvida", ITSA: "Itausa", ITUB: "Itau(?: Unibanco)?", JBSS: "JBS", LREN: "Lojas Renner|Renner",
  MBRF: "MBRF|Marfrig|BRF", MGLU: "Magazine Luiza|Magalu", MRFG: "Marfrig", NATU: "Natura", PCAR: "Pao de Acucar|GPA", PETR: "Petrobras", PRIO: "Prio|PRIO", RADL: "Raia Drogasil|RD Saude", RAIL: "Rumo", RAIZ: "Raizen", RDOR: "Rede D'Or", RENT: "Localiza", SANB: "Santander Brasil|Santander", SBSP: "Sabesp",
  SUZB: "Suzano", TIMS: "TIM", UGPA: "Ultrapar", USIM: "Usiminas", VALE: "Vale(?! a pena| do | da )", VBBR: "Vibra", VIVT: "Telefonica Brasil|Vivo", WEGE: "WEG|Weg", YDUQ: "Yduqs",
};
const casa = (titulo: string, nome: string) => new RegExp(`(?<![\\p{L}\\d])(?:${nome})(?![\\p{L}\\d])`, "u").test(titulo);

/** Se a manchete cita o ativo, pelo código, pela empresa ou, nas criptomoedas, pelo nome. Um título pode citar sem que se perceba aqui, mas o que aparece é mesmo dele. */
export function cita(manchete: string, { codigo, tipo, nome }: { codigo: string; tipo: string; nome: string }) {
  const titulo = limpa(manchete);
  if (tipo === "tesouro") return casa(titulo, "Tesouro (?:Direto|Selic|IPCA|Prefixado|Renda|Educa)\\+?");
  if (tipo === "cripto") return casa(titulo, codigo) || (nome.length > 3 && casa(titulo.toLowerCase(), limpa(nome).toLowerCase().replace(/[^a-z0-9 ]/g, ".")));
  if (tipo !== "acao") return casa(titulo, codigo);
  const raiz = codigo.slice(0, 4);
  return casa(titulo, `${raiz}\\d{1,2}`) || (!!APELIDOS[raiz] && casa(titulo, APELIDOS[raiz]));
}
