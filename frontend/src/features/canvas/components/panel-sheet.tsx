import { cn } from "cn";
import { XIcon } from "lucide-react";
import type { ReactNode, RefObject } from "react";

import { SCREEN_CONTROL } from "@/components/screen-control";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerClose, DrawerContent, DrawerTitle } from "@/components/ui/drawer";

/** 止まる高さ。画面に占める割合。低いほうでは、カードを足した結果が上に残したボードで見える。 */
const SNAP_POINTS = [0.6, 1];

/**
 * 指で使う端末で、画面の下の端から出すパネル。帯を上下に動かすと高さが変わり、下へ払うと閉じる。
 * 開いたまま上に残ったボードを触れるよう、後ろを覆わず、外を押しても閉じない。
 * 閉じている間も置いておく。Base UI は、初めから開いているシートを動かさずに出すため。
 */
export function PanelSheet({
  open,
  label,
  panel,
  closeLabel,
  onClose,
  children,
}: {
  open: boolean;
  label: string;
  panel: RefObject<HTMLDivElement | null>;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Drawer
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      modal={false}
      disablePointerDismissal
      snapPoints={SNAP_POINTS}
      // 広げたシートを勢いよく払っても、いきなり閉じずに低いほうの高さで止める
      snapToSequentialPoints
    >
      <DrawerContent
        ref={panel}
        // 検索欄に移すと、開くたびに画面のキーボードが出てシートを隠すため
        initialFocus={panel}
        data-floating-panel
        className={cn(
          SCREEN_CONTROL,
          "bg-transparent [--drawer-bleed-background:var(--glass)] [--glass-tint:--alpha(var(--glass)/86%)] [--sheet-hidden:var(--drawer-snap-point-offset,0px)] data-[swipe-direction=down]:rounded-t-2xl motion-reduce:transition-none",
        )}
      >
        {/*
          シートは高いほうの高さのまま下へずれるので、画面の外に出た分（--sheet-hidden）を縮め、最後まで
          スクロールできるようにする。Base UI の --drawer-snap-point-offset は子に継がれないので、別の変数に写す
        */}
        <div className="flex h-[calc(100%-var(--sheet-hidden))] min-h-0 flex-col text-foreground">
          <div className="relative flex h-12 shrink-0 items-center pt-1 pr-2 pl-4">
            <div
              aria-hidden
              className="absolute top-1.5 left-1/2 h-1 w-9 -translate-x-1/2 rounded-full bg-foreground/25"
            />
            <DrawerTitle className="flex-1 truncate text-sm">{label}</DrawerTitle>
            <DrawerClose
              render={
                <Button
                  variant="ghost"
                  size="icon-lg"
                  className="rounded-full"
                  aria-label={closeLabel}
                />
              }
            >
              <XIcon />
            </DrawerClose>
          </div>
          {children}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
