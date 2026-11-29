import type { AppType } from "@taleweaver/backend/api";
import { hc } from "hono/client";
import ky from "ky";

/**
 * backend の API の RPC クライアント。型は hono の RPC で backend から取り、通信は ky で行う。
 * 開発では vite が /api を backend に中継する。
 *
 * 4xx は例外にせず、呼ぶ関数が応答の型で見分ける。ky に投げさせると、応答の型には 404 などが残るのに
 * 実際には届かず、型と動きが食い違う。5xx は ky に投げさせる。ky は投げた応答しか試し直さないため。
 */
const fetchWithKy: typeof fetch = (input, init) =>
  ky(input, { ...init, throwHttpErrors: (status) => status >= 500 });

export const backend = hc<AppType>(window.location.origin, { fetch: fetchWithKy }).api.v1;
