-- Dividendos, juros sobre capital próprio e rendimentos, por ação ou cota e antes do imposto. Dados públicos, da coleta.
CREATE TABLE provento (
  codigo TEXT NOT NULL,
  com TEXT NOT NULL, -- quem tinha o papel no fim deste dia recebe
  tipo TEXT NOT NULL, -- dividendo, jcp ou rendimento
  parcela INTEGER NOT NULL, -- a ordem de pagamento, quando o mesmo anúncio é pago em partes
  valor REAL NOT NULL,
  pagamento TEXT, -- vazio nos antigos e nos que ainda não têm data
  PRIMARY KEY (codigo, com, tipo, parcela)
) WITHOUT ROWID;

-- Desdobramentos, grupamentos e bonificações: no pregão seguinte a `data`, cada papel vira `fator` papéis.
CREATE TABLE evento (
  codigo TEXT NOT NULL,
  data TEXT NOT NULL,
  tipo TEXT NOT NULL,
  fator REAL NOT NULL,
  PRIMARY KEY (codigo, data, tipo)
) WITHOUT ROWID;
