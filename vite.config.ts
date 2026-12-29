import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { defineConfig, type Plugin } from "vite";
import { Logo } from "./src/Logo.tsx";

const TOQUE = 'matchMedia("(pointer: coarse)").matches';
/** O que o glisse não deixa escolher, [como está, como fica]: no celular ele travava a abertura, ensaiando escondido a barra e desenhando o brilho das bordas no triplo do tamanho. */
const TROCAS = [
  ["const quiet = () => document.hidden ||", `const quiet = () => document.hidden || ${TOQUE} ||`],
  ["edge, Math.min(devicePixelRatio || 1, 3));", `edge, Math.min(devicePixelRatio || 1, ${TOQUE} ? 1.5 : 3));`],
];
const ajustaGlisse: Plugin = {
  name: "ajusta-glisse",
  enforce: "pre",
  config: () => ({ optimizeDeps: { exclude: ["glisse"] } }), // pré-compilado, ele não passaria pelo transform
  transform(codigo, id) {
    if (!/glisse\/dist\/index\.js/.test(id)) return;
    for (const [de, para] of TROCAS) {
      if (codigo.split(de).length !== 2) this.error(`O glisse mudou por dentro: reveja "${de}" no vite.config.ts.`);
      codigo = codigo.replace(de, para);
    }
    return { code: codigo, map: null };
  },
};

/** A logo já vai no index.html, no lugar exato em que o cabeçalho a põe: em celular fraco ela aparece enquanto o programa ainda está abrindo. */
const logo: Plugin = { name: "logo", transformIndexHtml: (html) => html.replace("<!--logo-->", () => renderToStaticMarkup(createElement(Logo, { className: "h-11" }))) };

export default defineConfig({
  plugins: [ajustaGlisse, logo, react(), tailwindcss()],
  server: { port: 5177, strictPort: true },
  preview: { port: 4177, strictPort: true },
});
