import { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";

/** 読むか写すときに、つないでから終えるまで待つ長さ。collab につながらないまま待ち続けないため。 */
const TIMEOUT_MS = 15_000;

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
 */
export function openDocument(
  name: string,
  doc: Y.Doc,
  onChange: () => void,
): { readonly awareness: Awareness; readonly close: () => void } {
  const provider = new HocuspocusProvider({
    url: collabUrl(),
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

/** サーバーが持っているドキュメントを 1 回だけ read で読み、すぐ閉じる。15 秒のうちに読めなければ失敗にする。 */
export async function readDocument<T>(name: string, read: (doc: Y.Doc) => T): Promise<T> {
  const source = connect(name);
  try {
    await withTimeout(source.synced);
    return read(source.doc);
  } finally {
    source.close();
  }
}

/**
 * ドキュメント from の中身を、空のドキュメント to に写す。to のサーバーが受け取り終えたら解決する。
 * from はサーバーが持っている状態を読む（docs/board.md の「複製」）。15 秒のうちに写し終えなければ失敗にする。
 */
export async function copyDocument(from: string, to: string): Promise<void> {
  const source = connect(from);
  const target = connect(to);
  const copy = async () => {
    await Promise.all([source.synced, target.synced]);
    Y.applyUpdate(target.doc, Y.encodeStateAsUpdate(source.doc));
    // 変更を送るとき provider が数を増やし、サーバーが受け取ったと返すと減らす
    await new Promise<void>((resolve) => {
      if (!target.provider.hasUnsyncedChanges) resolve();
      target.provider.on("unsyncedChanges", () => {
        if (!target.provider.hasUnsyncedChanges) resolve();
      });
    });
  };
  try {
    await withTimeout(copy());
  } finally {
    source.close();
    target.close();
  }
}

async function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("collab が時間内に応えなかった")), TIMEOUT_MS);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** 読むか写すために、新しいドキュメントで collab につなぐ。synced は最初に同期し終えたら解決する。 */
function connect(name: string) {
  const doc = new Y.Doc();
  let synced!: () => void;
  const done = new Promise<void>((resolve) => {
    synced = resolve;
  });
  const provider = new HocuspocusProvider({
    url: collabUrl(),
    preserveTrailingSlash: true,
    name,
    document: doc,
    onSynced: () => synced(),
  });
  const close = () => {
    provider.destroy();
    doc.destroy();
  };
  return { doc, provider, synced: done, close };
}

/**
 * 開発では vite が /collab/ を collab に中継する。末尾の / を残さないと、provider が / を消し、
 * vite の中継の前方一致に掛からない。
 */
function collabUrl(): string {
  const url = new URL("/collab/", window.location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.href;
}
