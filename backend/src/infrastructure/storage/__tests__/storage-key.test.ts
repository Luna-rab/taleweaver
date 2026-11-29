import { describe, expect, it } from "vitest";

import { ImageContentType } from "../../../domain/value-objects/image-content-type.js";
import { ImageId } from "../../../domain/value-objects/image-id.js";
import { newStorageKey } from "../storage-key.js";

const imageId = ImageId("0190a000-0000-7000-8000-000000000000");

describe("newStorageKey", () => {
  it("画像の id の下に置き、拡張子は MIME タイプの subtype から決めて jpeg だけ jpg にする", () => {
    expect(newStorageKey(imageId, ImageContentType("image/jpeg"))).toMatch(
      new RegExp(`^${imageId}/[0-9a-f-]{36}\\.jpg$`),
    );
    expect(newStorageKey(imageId, ImageContentType("image/webp"))).toMatch(/\.webp$/);
  });

  it("同じ画像でも呼ぶたびに違うキーを作る", () => {
    const type = ImageContentType("image/png");
    expect(newStorageKey(imageId, type)).not.toBe(newStorageKey(imageId, type));
  });
});
