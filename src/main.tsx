import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import "./aplicativo.ts";
import { Area } from "./Area.tsx";
import { AREAS } from "./areas.ts";
import { Conta } from "./Conta.tsx";
import { Inicio } from "./Inicio.tsx";
import { Site } from "./Site.tsx";

createRoot(document.getElementById("app")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user" transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}>
      <LazyMotion features={domAnimation} strict>
        <BrowserRouter>
          <Routes>
            <Route element={<Site />}>
              <Route index element={<Inicio />} />
              {AREAS.map((a) => <Route key={a.para} path={a.para} element={<Area {...a} />} />)}
              <Route path="/conta" element={<Conta />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </LazyMotion>
    </MotionConfig>
  </StrictMode>,
);
