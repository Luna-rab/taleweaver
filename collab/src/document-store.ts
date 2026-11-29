/** Yjs のドキュメントの保存先。中身を解釈せず、Yjs が符号化したバイナリのまま読み書きする。 */
export interface DocumentStore {
  /** 保存したことのないドキュメントなら null を返す。 */
  fetch(name: string): Promise<Uint8Array | null>;
  /** ドキュメントの全体を、前の値に上書きして保存する。 */
  store(name: string, state: Uint8Array): Promise<void>;
}
