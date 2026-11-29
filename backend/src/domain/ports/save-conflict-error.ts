/**
 * repository の save が、ほかの処理の書き込みとぶつかったので保存しなかった。業務の結果ではないので
 * Decision にはせず、呼ぶ側はその集約を飛ばして次の実行に任せる。
 */
export class SaveConflictError extends Error {}
