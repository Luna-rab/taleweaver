import { createHash, randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

import { type Database, connect } from "../../client.js";

const MIGRATIONS = "drizzle";
const TEMPLATE = "taleweaver_test_template";

/** TEST_DATABASE_URL を返す。開発用の DATABASE_URL には決してつながない。 */
export function testDatabaseUrl(): string {
  // vitest は .env.development を読まないので、ここで読む。すでにある環境変数は上書きされない。
  if (process.env.TEST_DATABASE_URL === undefined && existsSync(".env.development")) {
    process.loadEnvFile(".env.development");
  }
  const url = process.env.TEST_DATABASE_URL;
  if (url === undefined) throw new Error("TEST_DATABASE_URL がない");
  return url;
}

function withDatabase(url: string, name: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${name}`;
  return parsed.toString();
}

async function admin<T>(work: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: testDatabaseUrl() });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

function migrationsHash(): string {
  const hash = createHash("sha256");
  readdirSync(MIGRATIONS, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .toSorted()
    .forEach((file) => hash.update(file).update(readFileSync(file)));
  return hash.digest("hex");
}

/**
 * マイグレーションを当てたテンプレートの DB を用意する。vitest の globalSetup から呼ぶ。
 * Stryker は vitest を並べて動かすので、advisory lock で 1 つずつにし、マイグレーションが変わったときだけ作り直す。
 */
export async function prepareTemplate(): Promise<void> {
  const hash = migrationsHash();
  await admin(async (client) => {
    await client.query("SELECT pg_advisory_lock(hashtext($1))", [TEMPLATE]);
    try {
      const { rows } = await client.query<{ comment: string | null }>(
        "SELECT shobj_description(oid, 'pg_database') AS comment FROM pg_database WHERE datname = $1",
        [TEMPLATE],
      );
      if (rows[0]?.comment === hash) return;
      if (rows.length > 0) {
        await client.query(`ALTER DATABASE ${TEMPLATE} IS_TEMPLATE false`);
        await client.query(`DROP DATABASE ${TEMPLATE} WITH (FORCE)`);
      }
      await client.query(`CREATE DATABASE ${TEMPLATE}`);
      const { db, close } = connect(withDatabase(testDatabaseUrl(), TEMPLATE));
      try {
        await migrate(db, { migrationsFolder: MIGRATIONS });
      } finally {
        await close();
      }
      await client.query(`ALTER DATABASE ${TEMPLATE} IS_TEMPLATE true`);
      await client.query(`COMMENT ON DATABASE ${TEMPLATE} IS '${hash}'`);
    } finally {
      await client.query("SELECT pg_advisory_unlock(hashtext($1))", [TEMPLATE]);
    }
  });
}

export type TestDatabase = {
  readonly url: string;
  readonly db: Database;
  /** 接続を閉じて、DB を消す。 */
  readonly drop: () => Promise<void>;
};

/**
 * テンプレートから、そのテストだけが使う空の DB を作る。テストを並べて動かしても、互いの行が混ざらない。
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const name = `taleweaver_test_${randomUUID().replaceAll("-", "")}`;
  await admin((client) => client.query(`CREATE DATABASE ${name} TEMPLATE ${TEMPLATE}`));
  const url = withDatabase(testDatabaseUrl(), name);
  const { db, close } = connect(url);
  return {
    url,
    db,
    drop: async () => {
      await close();
      await admin((client) => client.query(`DROP DATABASE ${name} WITH (FORCE)`));
    },
  };
}
