import { type LucideIcon, PanelRightCloseIcon, PanelRightOpenIcon } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDefaultLayout, usePanelRef } from "react-resizable-panels";

import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SidePanelElementContext } from "@/components/use-side-panel-element";
import { useIsMobile } from "@/hooks/use-mobile";

/** タブのアイコンを縦に並べた帯の幅（px）。パネルを閉じても、この幅だけ残す。帯の w-12 とそろえる。 */
const RAIL_WIDTH = 48;
const DEFAULT_WIDTH = 400;
/** 開いているときの、帯を除いた中身の最小の幅（px）。 */
const MIN_CONTENT_WIDTH = 280;

export type SidePanelTab = {
  readonly value: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly content: ReactNode;
};

/**
 * main の右に、タブで中身を切り替えるパネルを並べる。パネルの左端にタブのアイコンを縦に並べる。
 * タブの中身はパネルの残りの幅と高さいっぱいに置く。見出し・余白・スクロールは中身の側で付ける。
 * パネルは閉じてもアイコンの帯の幅だけ残り、アイコンを押すと開いてそのタブに移る。
 * 開いているときに選んでいるタブのアイコンを押すと閉じる。帯の一番下のボタンでも開閉できる。
 * パネルは main の上に重ねず横に並べるので、開くと main が狭まり、main の右端のものが隠れない。
 * 境目をドラッグして幅を変え、最小の幅より狭めると閉じる。開閉と幅は localStorage に残し、読み直しても戻す。
 * 左の Sidebar が開閉して全体の幅が変わっても、パネルは幅を px で保ち、main だけが伸び縮みする。
 */
export function SidePanelLayout({
  main,
  tabs,
}: {
  main: ReactNode;
  tabs: readonly [SidePanelTab, ...SidePanelTab[]];
}) {
  const { t } = useTranslation();
  const panel = usePanelRef();
  const group = useRef<HTMLDivElement>(null);
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({ id: "side-panel" });
  // 狭い画面では、残した開閉と幅を使わず閉じた状態で始める。パネルの最小の幅で main が埋まり、キャンバスが見えなくなるため
  const isMobile = useIsMobile();
  // 開くときは expand ではなくこの幅で開く。expand は閉じる前の幅を覚えていない（閉じたまま読み直した）とき、最小の幅で開くため
  const width = useRef(DEFAULT_WIDTH);
  const [tab, setTab] = useState(tabs[0].value);
  const [open, setOpen] = useState(false);
  const sideElement = useRef<HTMLDivElement>(null);
  const toggleLabel = open ? t("sidePanel.close") : t("sidePanel.open");
  const ToggleIcon = open ? PanelRightCloseIcon : PanelRightOpenIcon;

  return (
    <ResizablePanelGroup
      elementRef={group}
      defaultLayout={isMobile ? undefined : defaultLayout}
      onLayoutChanged={(layout, meta) => {
        onLayoutChanged(layout, meta);
        const isOpen = panel.current?.isCollapsed() === false;
        setOpen(isOpen);
        // 幅は画面に描いた幅ではなく、レイアウトの割合と全体の幅から求める。開閉の動きの途中で描いた幅を測ると、
        // 閉じかけの最小より狭い幅を覚えてしまい、次に開くときにその幅で開こうとしてまた閉じるため
        const side = layout["side"];
        if (side !== undefined && isOpen && group.current !== null)
          width.current = (side / 100) * group.current.offsetWidth;
      }}
      // 開閉は左の Sidebar と同じ 200ms・等速で動かす。ドラッグ中（data-resizing）は動かさない。動かすと幅がポインターに遅れてついてくるため
      className="[&:not([data-resizing])>[data-panel]]:transition-[flex-grow] [&:not([data-resizing])>[data-panel]]:duration-200 [&:not([data-resizing])>[data-panel]]:ease-linear motion-reduce:*:data-panel:transition-none"
    >
      <ResizablePanel id="main" className="relative">
        {main}
      </ResizablePanel>
      <ResizableHandle className="bg-sidebar-border" />
      <ResizablePanel
        id="side"
        panelRef={panel}
        elementRef={sideElement}
        defaultSize={isMobile ? RAIL_WIDTH : DEFAULT_WIDTH}
        minSize={RAIL_WIDTH + MIN_CONTENT_WIDTH}
        maxSize={RAIL_WIDTH + 640}
        collapsible
        collapsedSize={RAIL_WIDTH}
        groupResizeBehavior="preserve-pixel-size"
      >
        <Tabs
          value={tab}
          onValueChange={setTab}
          orientation="vertical"
          // 閉じて帯の幅だけになったとき、はみ出した中身でパネルに横のスクロールバーが出ないよう切り取る
          className="h-full gap-0 overflow-hidden bg-background"
        >
          <div
            // 帯のボタンを押してもフォーカスを移さない。ボタンにフォーカスが残ると、キャンバスのショートカット
            // （キャンバスの外のボタンにフォーカスがあるときは効かない）が、キャンバスを押し直すまで止まるため。
            // Tab キーでは今までどおりボタンに移れる
            onMouseDown={(event) => event.preventDefault()}
            className="flex w-12 shrink-0 flex-col items-center border-r border-sidebar-border bg-sidebar py-3"
          >
            <TabsList className="h-auto! min-h-0 flex-1 justify-start gap-3 rounded-none bg-transparent p-0">
              {tabs.map(({ value, label, icon: Icon }) => (
                <Tooltip key={value}>
                  <TooltipTrigger
                    render={
                      <TabsTrigger
                        value={value}
                        aria-label={label}
                        // 選んでいるタブを押しても onValueChange は呼ばれないので、開閉はここで行う。
                        // tab は押す前に選んでいたタブなので、ほかのタブを押したときは開いたまま切り替える
                        onClick={() => {
                          if (!open) panel.current?.resize(width.current);
                          else if (value === tab) panel.current?.collapse();
                        }}
                        className="size-8.5! flex-none justify-center! rounded-md p-0 text-sidebar-foreground not-data-active:hover:bg-sidebar-accent shadow-none! data-active:bg-neutral-200 data-active:text-foreground [&_svg:not([class*='size-'])]:size-5"
                      />
                    }
                  >
                    <Icon aria-hidden />
                  </TooltipTrigger>
                  <TooltipContent side="left">{label}</TooltipContent>
                </Tooltip>
              ))}
            </TabsList>
            {/* 開閉のボタンはタブではないので、tablist の外の帯の一番下に置く。アイコンは押すと起きること（開く・閉じる）を表す */}
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    aria-label={toggleLabel}
                    onClick={() =>
                      open ? panel.current?.collapse() : panel.current?.resize(width.current)
                    }
                    className="size-8.5 rounded-md p-0 text-sidebar-foreground hover:bg-sidebar-accent"
                  />
                }
              >
                <ToggleIcon aria-hidden className="size-5" />
              </TooltipTrigger>
              <TooltipContent side="left">{toggleLabel}</TooltipContent>
            </Tooltip>
          </div>
          {/* 見出しも余白もスクロールも付けず、中身の見た目は使う側が決める */}
          {tabs.map(({ value, content }) => (
            <TabsContent
              key={value}
              value={value}
              // 選んでいないタブの中身も消さず、検索欄に打った言葉などを残す。
              // 閉じて帯の幅だけになったときは、見えない中身に Tab キーでフォーカスが移らないようにする
              keepMounted
              inert={!open}
              // 閉じても中身はこの幅より縮めず、はみ出した分を Tabs で切り取る。幅が 0 まで縮むと、
              // 右に寄せたボタンやスクロールバーが左へはみ出して帯に重なる
              style={{ minWidth: MIN_CONTENT_WIDTH }}
              className="flex flex-col"
            >
              <SidePanelElementContext value={sideElement}>{content}</SidePanelElementContext>
            </TabsContent>
          ))}
        </Tabs>
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
