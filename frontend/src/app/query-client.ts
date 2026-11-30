import { QueryClient } from "@tanstack/react-query";

/**
 * アプリと同じ既定の設定で QueryClient を作る。テストはキャッシュを分けるため、テストごとにこれで作る。
 * query ごとの設定は features の hook のファイルに書く。
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // 試し直しは infrastructure の ky が行う。TanStack Query でも試し直すと、回数が掛け算で増える。
        retry: false,
      },
    },
  });
}

/** アプリ全体で使う QueryClient。 */
export const queryClient = createQueryClient();
