import type { ComponentProps } from "react";

import { FloatingPanel } from "@/features/canvas/components/floating-panel";
import { PanelSheet } from "@/features/canvas/components/panel-sheet";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * ボードに重ねるパネル。広い画面では動かせるパネルを浮かせ、狭い画面では動かす余地がないので下からシートを出す。
 * 閉じている間も置いておき、open で開閉する。中身（children）は、開いている間だけ描く。
 * id・role・defaultBox・minSize は、浮かせるときだけ使う。
 */
export function BoardPanel({
  open,
  ...props
}: ComponentProps<typeof FloatingPanel> & { open: boolean }) {
  const isMobile = useIsMobile();
  if (!isMobile) return open && <FloatingPanel {...props} />;
  const { label, panel, closeLabel, onClose, children } = props;
  return (
    <PanelSheet open={open} label={label} panel={panel} closeLabel={closeLabel} onClose={onClose}>
      {children}
    </PanelSheet>
  );
}
