import { Panel } from "@xyflow/react";
import { cn } from "cn";
import { Redo2Icon, Undo2Icon } from "lucide-react";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";

import { LabeledTooltip } from "@/components/labeled-tooltip";
import { SCREEN_CONTROL } from "@/components/screen-control";
import { Button } from "@/components/ui/button";
import type { OpenedCanvas } from "@/features/canvas/use-canvas";

/**
 * 狭い画面で、キャンバスの左上に浮かせる、元に戻す・やり直すボタン。ショートカットを使えない指の操作のために置く。
 * 上に置くのは、下から出るシート（PanelSheet）を開いたまま押せるようにするため。ReactFlow の子に置く。
 */
export function HistoryButtons({
  history: { undo, redo, canUndo, canRedo },
}: {
  history: OpenedCanvas["history"];
}) {
  const { t } = useTranslation();
  return (
    <Panel
      position="top-left"
      // 左は、一覧を開くボタン（CanvasListOpener。左の端から 56px まで）の隣に並べる
      className={cn(SCREEN_CONTROL, "mt-4 ml-16 flex rounded-full p-1")}
    >
      <HistoryButton label={t("canvas.undo")} disabled={!canUndo} onClick={undo}>
        <Undo2Icon />
      </HistoryButton>
      <HistoryButton label={t("canvas.redo")} disabled={!canRedo} onClick={redo}>
        <Redo2Icon />
      </HistoryButton>
    </Panel>
  );
}

function HistoryButton({ label, ...props }: { label: string } & ComponentProps<typeof Button>) {
  return (
    <LabeledTooltip
      label={label}
      render={<Button variant="ghost" size="icon" className="w-9 rounded-full" {...props} />}
    />
  );
}
