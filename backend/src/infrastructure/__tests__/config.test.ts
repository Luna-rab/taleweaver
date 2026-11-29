import { describe, expect, it } from "vitest";
import { ZodError } from "zod";

import { loadConfig } from "../config.js";

const required = {
  DATABASE_URL: "postgres://localhost/db",
  S3_REGION: "us-east-1",
  IMAGES_BUCKET: "images",
};

/** 例外になった環境変数の名前を返す。文言ではなく、どの変数が原因かを比べる。 */
function rejectedVariables(env: NodeJS.ProcessEnv): PropertyKey[] {
  try {
    loadConfig(env);
  } catch (error) {
    if (error instanceof ZodError) return error.issues.flatMap((i) => i.path);
    throw error;
  }
  throw new Error("例外にならなかった");
}

describe("loadConfig", () => {
  it("鍵を両方渡せば、その鍵で S3 につなぐ", () => {
    const config = loadConfig({
      ...required,
      S3_ACCESS_KEY_ID: "id",
      S3_SECRET_ACCESS_KEY: "secret",
    });

    expect(config.s3Credentials).toEqual({ accessKeyId: "id", secretAccessKey: "secret" });
  });

  it("鍵を両方省けば、AWS SDK の既定の認証情報を使うよう null にする", () => {
    expect(loadConfig(required).s3Credentials).toBeNull();
  });

  it("鍵を片方だけ渡すと例外を投げる", () => {
    expect(() => loadConfig({ ...required, S3_ACCESS_KEY_ID: "id" })).toThrow(ZodError);
    expect(() => loadConfig({ ...required, S3_SECRET_ACCESS_KEY: "secret" })).toThrow(ZodError);
  });

  it('S3_FORCE_PATH_STYLE の "false" を false と読み、省けば false にする', () => {
    expect(loadConfig({ ...required, S3_FORCE_PATH_STYLE: "false" }).S3_FORCE_PATH_STYLE).toBe(
      false,
    );
    expect(loadConfig({ ...required, S3_FORCE_PATH_STYLE: "true" }).S3_FORCE_PATH_STYLE).toBe(true);
    expect(loadConfig(required).S3_FORCE_PATH_STYLE).toBe(false);
  });

  it("足りない変数と、URL でない S3_ENDPOINT を、どの変数かを載せて拒否する", () => {
    expect(rejectedVariables({ S3_REGION: "us-east-1", IMAGES_BUCKET: "images" })).toEqual([
      "DATABASE_URL",
    ]);
    expect(rejectedVariables({ ...required, S3_ENDPOINT: "storage 8333" })).toEqual([
      "S3_ENDPOINT",
    ]);
  });
});
