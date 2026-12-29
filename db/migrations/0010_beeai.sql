-- As conversas com a BeeAI. `minha` é 1 no que a pessoa escreveu.
CREATE TABLE conversa (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  mexida_em INTEGER NOT NULL
);
CREATE INDEX conversa_de ON conversa (usuario_id, mexida_em);
CREATE TABLE mensagem (
  id INTEGER PRIMARY KEY,
  conversa_id INTEGER NOT NULL REFERENCES conversa (id) ON DELETE CASCADE,
  minha INTEGER NOT NULL,
  texto TEXT NOT NULL
);
CREATE INDEX mensagem_de ON mensagem (conversa_id);
-- Os textos prontos: enquanto os números não mudam, a mesma explicação serve, sem gastar outra pergunta. `fatos` é o hash deles. Ficam uma semana.
CREATE TABLE explicacao (
  usuario_id INTEGER NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
  qual TEXT NOT NULL,
  fatos TEXT NOT NULL,
  texto TEXT NOT NULL,
  em INTEGER NOT NULL,
  PRIMARY KEY (usuario_id, qual, fatos)
) WITHOUT ROWID;
-- Quantas perguntas cada pessoa fez no dia. O dia vira à meia-noite de Londres, como a cota da Cloudflare.
CREATE TABLE uso (
  usuario_id INTEGER NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
  dia TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (usuario_id, dia)
) WITHOUT ROWID;
