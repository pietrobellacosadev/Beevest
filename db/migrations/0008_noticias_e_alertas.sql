-- Só o título, o endereço e a data: a notícia inteira fica no site de quem escreveu.
CREATE TABLE noticia (
  url TEXT PRIMARY KEY,
  titulo TEXT NOT NULL,
  fonte TEXT NOT NULL,
  em INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX noticia_em ON noticia (em);

-- Avisos de preço. Quem confere é worker/alertas.ts, a cada fechamento novo.
CREATE TABLE alerta (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
  codigo TEXT NOT NULL,
  acima INTEGER NOT NULL, -- 1 avisa quando sobe até o valor; 0, quando cai até ele
  valor REAL NOT NULL, -- acompanha os desdobramentos
  base TEXT NOT NULL, -- o último fechamento já conferido
  email INTEGER NOT NULL,
  data TEXT, -- o fechamento que chegou ao valor
  preco REAL,
  visto INTEGER NOT NULL DEFAULT 0,
  avisado INTEGER NOT NULL DEFAULT 0 -- 1 depois do e-mail
);
CREATE INDEX alerta_usuario ON alerta (usuario_id);
CREATE INDEX alerta_aberto ON alerta (codigo) WHERE data IS NULL;
