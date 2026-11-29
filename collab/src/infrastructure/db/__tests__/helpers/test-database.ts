import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";

import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { inject } from "vitest";
import type { TestProject } from "vitest/node";

import { type Database, connect } from "../../client.js";

declare module "vitest" {
  export interface ProvidedContext {
    testDatabaseUrl: string;
  }
}

/** TEST_DATABASE_URL の Postgres の URL を返す。開発用の DATABASE_URL には決してつながない。 */
function testServerUrl(database?: string): string {
  // vitest は .env.development を読まないので、ここで読む。すでにある環境変数は上書きされない。
  if (process.env.TEST_DATABASE_URL === undefined && existsSync(".env.development")) {
    process.loadEnvFile(".env.development");
  }
  const url = process.env.TEST_DATABASE_URL;
  if (url === undefined) throw new Error("TEST_DATABASE_URL がない");
  const parsed = new URL(url);
  if (database !== undefined) parsed.pathname = `/${database}`;
  return parsed.toString();
}

async function admin(sql: string): Promise<void> {
  const client = new Client({ connectionString: testServerUrl() });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

/**
 * テストの実行ごとにデータベースを作ってマイグレーションを当て、終わったら消す。vitest の globalSetup から呼ぶ。
 * 実行ごとに名前を変えるのは、VS Code の Vitest の watch とターミナルの実行が重なっても、互いのデータベースを消さないため。
 * テストはどれもこのデータベースを使い、ドキュメントの名前を randomUUID で分ける。
 */
export async function setupTestDatabase(project: TestProject): Promise<() => Promise<void>> {
  const name = `taleweaver_collab_test_${randomUUID().replaceAll("-", "")}`;
  await admin(`CREATE DATABASE ${name}`);
  const { db, close } = connect(testServerUrl(name));
  try {
    await migrate(db, { migrationsFolder: "drizzle" });
  } finally {
    await close();
  }
  project.provide("testDatabaseUrl", testServerUrl(name));
  return () => admin(`DROP DATABASE ${name} WITH (FORCE)`);
}

/** この実行のテスト用のデータベースにつなぐ。 */
export function connectTestDatabase(): { db: Database; close: () => Promise<void> } {
  return connect(inject("testDatabaseUrl"));
}
