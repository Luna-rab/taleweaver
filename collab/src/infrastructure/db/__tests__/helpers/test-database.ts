import { existsSync } from "node:fs";

import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

import { type Database, connect } from "../../client.js";

// テストはどれもこのデータベースを使い、ドキュメントの名前を randomUUID で分ける。
const DATABASE = "taleweaver_collab_test";

/** TEST_DATABASE_URL の Postgres の、テスト用のデータベースの URL を返す。開発用の DATABASE_URL には決してつながない。 */
function testDatabaseUrl(database?: string): string {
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

/** テスト用のデータベースを作り直し、マイグレーションを当てる。vitest の globalSetup から呼ぶ。 */
export async function prepareTestDatabase(): Promise<void> {
  const admin = new Client({ connectionString: testDatabaseUrl() });
  await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS ${DATABASE} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${DATABASE}`);
  } finally {
    await admin.end();
  }
  const { db, close } = connect(testDatabaseUrl(DATABASE));
  try {
    await migrate(db, { migrationsFolder: "drizzle" });
  } finally {
    await close();
  }
}

/** テスト用のデータベースにつなぐ。 */
export function connectTestDatabase(): { db: Database; close: () => Promise<void> } {
  return connect(testDatabaseUrl(DATABASE));
}
