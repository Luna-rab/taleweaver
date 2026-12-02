import { ArrowBigUpIcon, ChevronUpIcon, CommandIcon, DeleteIcon, OptionIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Kbd, KbdGroup } from "@/components/ui/kbd";

// react-hotkeys-hook が mod を ⌘ と Ctrl のどちらにするか決めるのと同じ判定。見せるキーと登録したキーをそろえる。
// iPhone と iPad は Mac に入れない
const isMac = /mac/i.test(navigator.userAgent) && !/iphone|ipad|ipod/i.test(navigator.userAgent);

/**
 * キー 1 つの見せ方。Mac では記号、それ以外では名前で見せる。
 * 読み上げには label を使い、なければ other を使う。
 */
type KeyFace = { readonly mac: ReactNode; readonly other: string; readonly label?: string };

const faces: Record<string, KeyFace> = {
  mod: { mac: <CommandIcon />, other: "Ctrl", label: isMac ? "Command" : "Ctrl" },
  ctrl: { mac: <ChevronUpIcon />, other: "Ctrl" },
  shift: { mac: <ArrowBigUpIcon />, other: "Shift" },
  alt: { mac: <OptionIcon />, other: "Alt", label: isMac ? "Option" : "Alt" },
  // Mac のキーボードの delete キーは、ほかの OS の Backspace にあたる
  delete: { mac: <DeleteIcon />, other: "Delete" },
  backspace: { mac: <DeleteIcon />, other: "Backspace" },
};

/**
 * ショートカットのキーを、キーの形の枠で並べて見せる。keys は react-hotkeys-hook の useHotkeys と同じ書き方
 * （例: "mod+shift+z"）で受け、登録したキーと見せるキーの書き方をそろえる。
 */
export function Shortcut({ keys }: { keys: string }) {
  return (
    // メニューのショートカットの欄は字の間を広げるので、キーの名前には効かないよう戻す
    <KbdGroup className="tracking-normal">
      {keys.split("+").map((key) => {
        const face = faces[key];
        if (face === undefined) return <Kbd key={key}>{key.toUpperCase()}</Kbd>;
        return (
          <Kbd key={key} aria-label={face.label ?? face.other}>
            {isMac ? face.mac : face.other}
          </Kbd>
        );
      })}
    </KbdGroup>
  );
}
