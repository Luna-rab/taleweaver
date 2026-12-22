import { cn } from "cn";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { inkColors } from "@/features/canvas/appearance/colors";
import { textBlock, textSize } from "@/features/canvas/appearance/text-look";
import type { InkColor } from "@/features/canvas/domain/ink";

/**
 * テキストの中身を打つ欄。打っている間は手元にだけ持ち、欄を離れたとき（Escape でも離れる）に onCommit で 1 回だけ書く。
 * 打つたびに書くと、1 文字ごとに元に戻す操作が 1 つ増えるため。
 * 欄の大きさは中身に合わせる。同じ文字を見えない要素にも書いて大きさを決め、欄をその上に重ねる。
 */
export function TextEditor({
  initial,
  fontSize,
  ink,
  width,
  onCommit,
}: {
  initial: string;
  fontSize: number;
  ink: InkColor;
  width: number | null;
  onCommit: (text: string) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(initial);
  return (
    <div className={cn("grid", inkColors[ink])} style={textSize(fontSize, width)}>
      {/* 末尾の改行の後にも 1 行分の高さを取るよう、空白を足す */}
      <div aria-hidden className={cn(textBlock(width), "invisible col-start-1 row-start-1")}>
        {`${draft} `}
      </div>
      <textarea
        // 置いたとき・ダブルクリックしたときに、すぐ打てるようにする
        autoFocus
        aria-label={t("drawing.tool.text")}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        // 書き直すときは末尾から打てるようにする。全部を選ぶと、最初の 1 文字で中身が消えるため
        onFocus={(event) => {
          const end = event.currentTarget.value.length;
          event.currentTarget.setSelectionRange(end, end);
        }}
        onBlur={() => onCommit(draft)}
        onKeyDown={(event) => {
          // 変換中の Escape は変換をやめるのに使うので、欄を離れない
          if (event.key === "Escape" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
        // React Flow に、欄の上のドラッグとホイールを画面やノードの操作として受けさせない。
        // 置いたばかりのテキストの欄は ViewportPortal の中にあり、React Flow の CSS で押せず選べない
        // （pointer-events と user-select が none）ので、押せて選べるように戻す
        className={cn(
          textBlock(width),
          "nodrag nowheel nopan pointer-events-auto col-start-1 row-start-1 resize-none overflow-hidden bg-transparent outline-none select-text",
          // 文字の白い縁（外側に 0.14em）が欄の端で切れないよう、文字の位置を変えずに欄を縁の分だけ広げる
          "m-[-0.14em] w-[calc(100%+0.28em)] p-[0.14em]",
        )}
      />
    </div>
  );
}
