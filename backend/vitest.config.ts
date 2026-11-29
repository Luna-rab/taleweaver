import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/__tests__/**/*.test.ts"],
    globalSetup: ["src/infrastructure/db/__tests__/helpers/global-setup.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      // 入口（サーバーと CLI を起動するだけのファイル）と drizzle-kit の設定は、テストから動かしても
      // 起動したことしか確かめられないので数えない。中身の処理は wiring.ts の runCli と wire で確かめる。
      exclude: [
        "src/**/__tests__/**",
        "src/index.ts",
        "src/presentation/cli/**",
        "src/infrastructure/db/drizzle.config.ts",
      ],
      reporter: ["text", "html", "json"],
      reportsDirectory: "coverage",
    },
  },
});
