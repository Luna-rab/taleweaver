import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { loadGuest } from "@/features/canvas/adapters/guest";
import { readOthers, writeOwn } from "@/features/canvas/adapters/presence";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Move, Position } from "@/features/canvas/domain/position";
import type { PeerActivity, PeerCursor, Presence } from "@/features/canvas/domain/presence";
import type { Awareness } from "@/infrastructure/collab/collab";

type OwnState = Omit<Presence, "guest">;

/**
 * 自分が今どこを指し、何を選び、何を動かしているかをほかの人に配り、ほかの人の同じ状態を読む。
 * awareness はドキュメントを開くまで null。
 *
 * カーソルとドラッグの位置はマウスが動くたびに変わるので、描く間隔（requestAnimationFrame）ごとに
 * まとめて 1 回だけ配る。動くたびに送ると、ほかの人の画面が追いつかないほど送るため。
 * ほかの人の状態は、カーソル（cursors）とそれ以外（others）に分けて返す。
 */
export function usePresence(awareness: Awareness | null) {
  const { t } = useTranslation();
  const [guest] = useState(() => loadGuest((number) => t("canvas.guest", { number })));
  const [others, setOthers] = useState<readonly PeerActivity[]>([]);
  const [cursors, setCursors] = useState<readonly PeerCursor[]>([]);
  const own = useRef<OwnState>({ cursor: null, selection: [], dragging: [], editing: null });
  const scheduled = useRef(false);

  useEffect(() => {
    if (awareness === null) return;
    writeOwn(awareness, { guest, ...own.current });
    // change は、だれかの状態の中身が変わったときだけ届く。生きていることを知らせるだけの送り直しでは届かない。
    // 自分が書いたとき（local）も届くが、ほかの人は変わっていないので読み直さない
    const read = () => {
      const peers = readOthers(awareness);
      setCursors(
        peers.flatMap(({ client, guest: g, cursor }) =>
          cursor === null ? [] : [{ client, guest: g, at: cursor }],
        ),
      );
      const activity = peers.map(({ client, guest: g, selection, dragging, editing }) => ({
        client,
        guest: g,
        selection,
        dragging,
        editing,
      }));
      // カーソルだけが動いたときは前の値を残し、ノードを作り直させない
      setOthers((prev) => (JSON.stringify(prev) === JSON.stringify(activity) ? prev : activity));
    };
    const onChange = (_: unknown, origin: unknown) => {
      if (origin !== "local") read();
    };
    awareness.on("change", onChange);
    read();
    return () => awareness.off("change", onChange);
  }, [awareness, guest]);

  const publish = (patch: Partial<OwnState>) => {
    if (awareness === null) return;
    own.current = { ...own.current, ...patch };
    if (scheduled.current) return;
    scheduled.current = true;
    requestAnimationFrame(() => {
      scheduled.current = false;
      writeOwn(awareness, { guest, ...own.current });
    });
  };

  return {
    others,
    cursors,
    setCursor: (cursor: Position | null) => publish({ cursor }),
    setSelection: (selection: readonly CanvasObjectId[]) => publish({ selection }),
    setDragging: (dragging: readonly Move[]) => publish({ dragging }),
    setEditing: (editing: CanvasObjectId | null) => publish({ editing }),
  };
}
