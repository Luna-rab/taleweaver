import { ArrowBigUpIcon, ChevronUpIcon, CommandIcon, DeleteIcon, OptionIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Kbd, KbdGroup } from "@/components/ui/kbd";

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

/** キー 1 つの見せ方。Mac では記号、それ以外では名前で見せる。label は読み上げに使う。 */
type KeyFace = { readonly mac: ReactNode; readonly other: ReactNode; readonly label: string };

const faces: Record<string, KeyFace> = {
  // mod は react-hotkeys-hook と同じく、Mac では ⌘、それ以外では Ctrl
  mod: { mac: <CommandIcon />, other: "Ctrl", label: isMac ? "Command" : "Ctrl" },
  ctrl: { mac: <ChevronUpIcon />, other: "Ctrl", label: "Ctrl" },
  shift: { mac: <ArrowBigUpIcon />, other: "Shift", label: "Shift" },
  alt: { mac: <OptionIcon />, other: "Alt", label: isMac ? "Option" : "Alt" },
  // Mac のキーボードの delete キーは、ほかの OS の Backspace にあたる
  delete: { mac: <DeleteIcon />, other: "Delete", label: "Delete" },
  backspace: { mac: <DeleteIcon />, other: "Backspace", label: "Backspace" },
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
          <Kbd key={key} aria-label={face.label}>
            {isMac ? face.mac : face.other}
          </Kbd>
        );
      })}
    </KbdGroup>
  );
}
