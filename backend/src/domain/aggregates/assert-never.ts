/**
 * switch で union のすべての場合を扱ったことを、型検査で確かめる。扱っていない場合が残っていれば、
 * value が never にならず、呼んだ行が型エラーになる。
 */
export function assertNever(value: never): never {
  throw new Error(`扱っていない値: ${JSON.stringify(value)}`);
}
