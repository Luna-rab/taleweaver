import { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";

/**
 * collab の Yjs のドキュメントを開き、閉じる関数を返す。onChange は、サーバーと最初に同期し終えてから、
 * 自分と他人の変更のたびに呼ぶ。同期する前に呼ぶと、空のドキュメントを空のボードと見分けられないため。
 *
 * 開発では vite が /collab/ を collab に中継する。末尾の / を残さないと、provider が / を消し、
 * vite の中継の前方一致に掛からない。
 */
export function openDocument(name: string, onChange: (doc: Y.Doc) => void): () => void {
  const doc = new Y.Doc();
  const notify = () => onChange(doc);
  const url = new URL("/collab/", window.location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";

  const provider = new HocuspocusProvider({
    url: url.href,
    preserveTrailingSlash: true,
    name,
    document: doc,
    // つなぎ直すたびに呼ばれる。off してから on し、変更の購読を 1 つに保つ。
    onSynced: () => {
      doc.off("update", notify);
      doc.on("update", notify);
      notify();
    },
  });

  return () => {
    provider.destroy();
    doc.destroy();
  };
}
