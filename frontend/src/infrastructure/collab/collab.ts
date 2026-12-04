import { HocuspocusProvider } from "@hocuspocus/provider";
import type * as Y from "yjs";

/**
 * つないでいる人どうしで配る、保存しない状態（Yjs の awareness）。カーソルや選択のように、
 * ドキュメントに残さず、元に戻す履歴にも入れたくないものを置く。閉じると、ほかの人から消える。
 */
export type Awareness = NonNullable<HocuspocusProvider["awareness"]>;

/**
 * collab の Yjs のドキュメントを開く。onChange は、サーバーと最初に同期し終えてから、
 * 自分と他人の変更のたびに呼ぶ。同期する前に呼ぶと、空のドキュメントを空のボードと見分けられないため。
 *
 * ドキュメントは呼ぶ側が作って渡し、閉じた後に呼ぶ側が destroy する。同期する前から、
 * 元に戻す履歴のようにドキュメントを見張るものを付けられるようにするため。
 *
 * 開発では vite が /collab/ を collab に中継する。末尾の / を残さないと、provider が / を消し、
 * vite の中継の前方一致に掛からない。
 */
export function openDocument(
  name: string,
  doc: Y.Doc,
  onChange: () => void,
): { readonly awareness: Awareness; readonly close: () => void } {
  const url = new URL("/collab/", window.location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";

  const provider = new HocuspocusProvider({
    url: url.href,
    preserveTrailingSlash: true,
    name,
    document: doc,
    // つなぎ直すたびに呼ばれる。off してから on し、変更の購読を 1 つに保つ。
    onSynced: () => {
      doc.off("update", onChange);
      doc.on("update", onChange);
      onChange();
    },
  });

  return {
    // awareness が null になるのは、provider の設定で awareness を切ったときだけ
    awareness: provider.awareness!,
    close: () => {
      doc.off("update", onChange);
      provider.destroy();
    },
  };
}
