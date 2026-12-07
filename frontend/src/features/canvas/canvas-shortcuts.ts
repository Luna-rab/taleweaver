/** キャンバスのショートカットを効かせる条件。どのショートカットも同じ条件で効かせるよう、hook に渡して useHotkeys に広げる。 */
export type CanvasShortcuts = {
  readonly enabled: boolean;
  readonly preventDefault: boolean;
  readonly ignoreEventWhen: (event: KeyboardEvent) => boolean;
};
