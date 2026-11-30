/// <reference types="vitest/config" />
import path from "path";

import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // 第 3 引数を "" にすると、VITE_ で始まらない値も読める。ここで読んだ値はブラウザには渡らない。
  const env = loadEnv(mode, import.meta.dirname, "");

  return {
    // React Compiler は Babel 版を使う。plugin-react の Rust 版（compiler: true）は experimental のため。
    plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
    server: {
      // このコンテナでは localhost が ::1(IPv6)だけに解決され、VS Code のポート転送は 127.0.0.1 につなぐので、既定の localhost では届かない
      host: "127.0.0.1",
      proxy: {
        // backend の API を同じオリジンに中継し、CORS の設定なしに呼べるようにする。localhost は ::1 に解決されるので IPv4 で指す。
        // キーは前方一致なので、末尾の / まで書き、/api-keys のような画面のパスを中継しないようにする。
        "/api/": { target: "http://127.0.0.1:3000" },
        // 共同編集の WebSocket も同じオリジンから張る。本番では配信側が /collab/ を collab に振り分ける。
        "/collab/": { target: "ws://127.0.0.1:1234", ws: true },
        // 本番では配信側（CDN やリバースプロキシ）が /images/* を画像のバケットに振り分ける。
        // 開発でも同じパスをストレージに中継し、frontend が環境ごとに画像の URL を変えずに済むようにする。
        ...(env.S3_ENDPOINT && env.IMAGES_BUCKET
          ? {
              "/images/": {
                target: env.S3_ENDPOINT,
                changeOrigin: true,
                rewrite: (requestPath: string) =>
                  requestPath.replace(/^\/images\//, `/${env.IMAGES_BUCKET}/`),
              },
            }
          : {}),
      },
    },
    test: {
      environment: "jsdom",
      setupFiles: ["./vitest.setup.ts"],
    },
  };
});
