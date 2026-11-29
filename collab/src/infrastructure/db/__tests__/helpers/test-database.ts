import { createHash, randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

import { type Database, connect } from "../../client.js";

const MIGRATIONS = "drizzle";
// テスト用の Postgres は backend と共有する。名前を backend のテスト（taleweaver_test_*）と分けないと、
// マイグレーションが違うので、互いのテンプレートを消して作り直し合う。
const TEMPLATE = "taleweaver_collab_test_template";
const PREFIX = "taleweaver_collab_test_";

/** TEST_DATABASE_URL を返す。開発用の DATABASE_URL には決してつながない。 */
function testDatabaseUrl(): string {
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
 * マイグレーションを当てたテンプレートのデータベースを用意する。vitest の globalSetup から呼ぶ。
 * マイグレーションが変わったときだけ作り直す。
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
  readonly db: Database;
  /** 接続を閉じて、データベースを消す。 */
  readonly drop: () => Promise<void>;
};

/** テンプレートから、そのテストだけが使う空のデータベースを作る。 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const name = `${PREFIX}${randomUUID().replaceAll("-", "")}`;
  await admin((client) => client.query(`CREATE DATABASE ${name} TEMPLATE ${TEMPLATE}`));
  const { db, close } = connect(withDatabase(testDatabaseUrl(), name));
  return {
    db,
    drop: async () => {
      await close();
      await admin((client) => client.query(`DROP DATABASE ${name} WITH (FORCE)`));
    },
  };
}
