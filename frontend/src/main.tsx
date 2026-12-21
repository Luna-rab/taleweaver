import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./app/app.tsx";
import "./app/i18n.ts";

import "./app/index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* 翻訳のファイルを読み終えるまで止まる。文言がまだないので、何も出さない */}
    <Suspense fallback={null}>
      <App />
    </Suspense>
  </StrictMode>,
);
