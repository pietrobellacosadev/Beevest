-- Dados públicos do mercado, gravados pela coleta (coleta/index.ts). Nenhum deles é da pessoa.
-- Tudo o que tem preço ou taxa: ações, FIIs, ETFs, BDRs, criptomoedas, Tesouro, índices, juros, moedas e expectativas.
CREATE TABLE ativo (
  codigo TEXT PRIMARY KEY, -- PETR4, BTC, CDI, "Tesouro Selic 01/03/2029", "Focus IPCA 2027"
  tipo TEXT NOT NULL,
  nome TEXT NOT NULL,
  valor REAL NOT NULL, -- o último de `serie`. Na bolsa, o fechamento, sem ajuste por dividendo nem desdobramento
  data TEXT NOT NULL,
  volume REAL, -- reais negociados no dia
  vencimento TEXT, -- do Tesouro
  taxa REAL -- do Tesouro: % ao ano para quem compra
) WITHOUT ROWID;
CREATE INDEX ativo_tipo ON ativo (tipo);

-- Um ano de valores por linha, {"12-28": 41.63}: o D1 cobra por linha lida e gravada, e assim dez anos de um ativo são dez linhas.
-- Os FIIs têm mais duas séries mensais: "HGLG11 patrimonio" (valor patrimonial da cota) e "HGLG11 rendimento" (fração da cota paga no mês).
CREATE TABLE serie (
  codigo TEXT NOT NULL,
  ano INTEGER NOT NULL,
  dias TEXT NOT NULL,
  PRIMARY KEY (codigo, ano)
) WITHOUT ROWID;

-- De quem é cada código da bolsa, pelas quatro primeiras letras: PETR3 e PETR4 são da mesma empresa. Inclui os FIIs.
CREATE TABLE empresa (
  raiz TEXT PRIMARY KEY,
  cnpj TEXT NOT NULL, -- só números
  setor TEXT NOT NULL
) WITHOUT ROWID;

-- Resultado das empresas, do início do exercício até `fim`, em reais e só a parte dos sócios da controladora.
CREATE TABLE balanco (
  cnpj TEXT NOT NULL,
  fim TEXT NOT NULL,
  inicio TEXT NOT NULL,
  receita REAL,
  lucro REAL,
  patrimonio REAL,
  acoes REAL, -- fora as em tesouraria. Vazio quando não deu para saber se a empresa informou em unidades ou em milhares
  PRIMARY KEY (cnpj, fim)
) WITHOUT ROWID;

-- Quando cada fonte respondeu pela última vez, e até que dia ela foi.
CREATE TABLE coleta (
  fonte TEXT PRIMARY KEY,
  em INTEGER NOT NULL,
  ate TEXT NOT NULL
) WITHOUT ROWID;
