import { QueryClient } from "@tanstack/react-query";

/** アプリ全体で使う TanStack Query の既定の設定。query ごとの設定は features の hook のファイルに書く。 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 試し直しは infrastructure の ky が行う。TanStack Query でも試し直すと、回数が掛け算で増える。
      retry: false,
    },
  },
});
