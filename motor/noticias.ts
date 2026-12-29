const limpa = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Como a imprensa chama as empresas mais citadas, quando não é pelo nome que está na B3. Aqui as maiúsculas contam: "Vale" é a empresa, e "vale" é outra coisa. */
const APELIDOS: Record<string, string> = {
  ABEV: "Ambev", ALOS: "Allos", ASAI: "Assai", AURE: "Auren", AXIA: "Axia|Eletrobras", AZUL: "Azul", BBAS: "(?:Banco do Brasil|BB)(?! DTVM)", BBDC: "Bradesco", BBSE: "BB Seguridade", BPAC: "BTG Pactual|BTG(?! Pactual)", BRAV: "Brava", CMIG: "Cemig", CMIN: "CSN Mineracao",
  CPLE: "Copel", CSAN: "Cosan", CSNA: "CSN", CXSE: "Caixa Seguridade", EGIE: "Engie", ELET: "Eletrobras|Axia", EMBJ: "Embraer", EMBR: "Embraer", ENGI: "Energisa", GGBR: "Gerdau", GOAU: "Gerdau", HAPV: "Hapvida", ITSA: "Itausa", ITUB: "Itau Unibanco|Itau(?! Unibanco)", JBSS: "JBS", LREN: "Lojas Renner|Renner",
  MBRF: "MBRF|Marfrig|BRF", MGLU: "Magazine Luiza|Magalu", MRFG: "Marfrig", NATU: "Natura", PCAR: "Pao de Acucar|GPA", PETR: "Petrobras", PRIO: "Prio|PRIO", RADL: "Raia Drogasil|RD Saude", RAIL: "Rumo(?! a| ao| aos| as)", RAIZ: "Raizen", RDOR: "Rede D'Or", RENT: "Localiza", SANB: "Santander Brasil|Santander(?! Brasil)", SBSP: "Sabesp",
  SUZB: "Suzano", TIMS: "TIM", UGPA: "Ultrapar", USIM: "Usiminas", VALE: "Vale(?!-| a pena| d[oa]s? | tudo| mais| menos| lembrar| ressaltar| investir| comprar| vender| apostar| ficar| ter| para )", VBBR: "Vibra", VIVT: "Telefonica Brasil|(?<!Ao )Vivo", WEGE: "WEG|Weg", YDUQ: "Yduqs",
};
/** O banco que dá palpite sobre outra empresa não é a notícia. */
const ANALISTA = /^(BBAS|BBDC|BPAC|ITUB|ITSA|SANB)/, PALPITE = "(?! (?:BBA|BBI|BI|Corretora|Asset|Investimentos|Seguridade|recomenda|eleva|corta|reduz|rebaixa|inicia|mantem|ve|preve|projeta|indica|lista|aponta|seleciona|troca|atualiza|estima|diz|calcula))";
/** Criptomoedas com nome de palavra comum, que só valem pelo código. */
const COMUM = /^(render|avalanche|pepe|near|sui|story|flow|optimism|gala|sand|tether gold|the graph)/i;
const casa = (titulo: string, nome: string) => new RegExp(`(?<![\\p{L}\\d])(?:${nome})(?![\\p{L}\\d])`, "u").test(titulo);

/** Se a manchete cita o ativo, pelo código, pela empresa ou, nas criptomoedas, pelo nome. Um título pode citar sem que se perceba aqui, mas o que aparece é mesmo dele. */
export function cita(manchete: string, { codigo, tipo, nome }: { codigo: string; tipo: string; nome: string }) {
  const titulo = limpa(manchete);
  if (tipo === "tesouro") return casa(titulo, "Tesouro (?:Direto|Selic|IPCA|Prefixado|Renda|Educa)\\+?");
  if (tipo === "cripto") { const chama = limpa(nome).replace(/[^a-z0-9 ]/gi, "."); return (codigo.length > 2 && casa(titulo, codigo)) || (nome.length > 3 && !COMUM.test(nome) && casa(titulo, `${chama}|${chama.toUpperCase()}`)); }
  if (tipo !== "acao") return casa(titulo, codigo);
  const raiz = codigo.slice(0, 4);
  // Com o código entre parênteses, a manchete já diz de quem fala.
  return casa(titulo, `${raiz}\\d{1,2}`) || (!!APELIDOS[raiz] && !/\([A-Z]{4}\d{1,2}\)/.test(titulo) && casa(titulo, `(?:${APELIDOS[raiz]})${ANALISTA.test(raiz) ? PALPITE : ""}`));
}
