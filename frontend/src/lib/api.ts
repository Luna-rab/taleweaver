import type { AppType } from "@taleweaver/backend/api";
import { hc } from "hono/client";

/** backend の API の RPC クライアント。開発では vite が /api を backend に中継する。 */
export const api = hc<AppType>(window.location.origin);
