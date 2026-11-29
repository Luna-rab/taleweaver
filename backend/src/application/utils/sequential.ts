/** items を 1 つずつ、前の f が終わってから f に通す。 */
export async function sequential<T, R>(
  items: readonly T[],
  f: (item: T) => Promise<R>,
): Promise<R[]> {
  return await items.reduce<Promise<R[]>>(
    async (done, item) => [...(await done), await f(item)],
    Promise.resolve([]),
  );
}
