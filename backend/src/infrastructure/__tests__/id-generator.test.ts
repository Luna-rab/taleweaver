import { setTimeout } from "node:timers/promises";

import { describe, expect, it } from "vitest";

import { UuidV7IdGenerator } from "../id-generator.js";

const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("UuidV7IdGenerator", () => {
  it("どの id も UUID v7 で作り、後から作った id ほど文字列として大きい", async () => {
    const ids = new UuidV7IdGenerator();
    // UUID v7 の並びはミリ秒の時刻で決まるので、同じミリ秒に作らないよう間を空ける。
    const all = () => [
      ids.newBoardId(),
      ids.newCardId(),
      ids.newCardEditionId(),
      ids.newCardSetId(),
      ids.newImageId(),
    ];
    const first = all();
    await setTimeout(2);
    const second = all();

    expect([...first, ...second].every((id) => uuidV7.test(id))).toBe(true);
    first.forEach((id, i) => expect(id < second[i]!).toBe(true));
  });
});
