ALTER TABLE alerta ADD COLUMN referencia REAL; -- o preço no último fechamento conferido
ALTER TABLE alerta ADD COLUMN salto INTEGER NOT NULL DEFAULT 0; -- 1 quando o preço mudou tanto que pode ser um desdobramento que a B3 não listou
ALTER TABLE alerta ADD COLUMN tentado INTEGER NOT NULL DEFAULT 0; -- a hora da última tentativa de mandar o e-mail; a do envio fica em `avisado`
