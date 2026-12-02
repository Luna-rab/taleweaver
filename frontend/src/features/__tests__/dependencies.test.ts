import { expect, test } from "vitest";

/**
 * feature が import してよいほかの feature。依存は一方向にし、循環させない（frontend/AGENTS.md）。
 * oxlint の no-restricted-imports は、overrides で同じ規則を書くと前の設定を置き換えるので、
 * feature ごとの許可を lint に書くと、ほかの禁止と組み合わせて書き直すことになる。ここで 1 か所に持つ。
 */
const ALLOWED: Record<string, readonly string[]> = {
  board: [],
  canvas: ["catalog"],
  catalog: [],
};

const sources = import.meta.glob<string>(
  ["/src/features/*/**/*.{ts,tsx}", "!/src/features/__tests__/**"],
  {
    query: "?raw",
    import: "default",
    eager: true,
  },
);

// path は /src/features/<feature>/... の形
const featureOf = (path: string) => path.split("/")[3];

test("どの feature にも、import してよい feature を決めている", () => {
  const features = [...new Set(Object.keys(sources).map(featureOf))];
  expect(features.filter((f) => !(f in ALLOWED))).toEqual([]);
});

test("feature は、決めた feature だけを import する", () => {
  const violations = Object.entries(sources).flatMap(([path, source]) => {
    const feature = featureOf(path);
    return [...source.matchAll(/from "@\/features\/([^/"]+)/g)]
      .map((m) => m[1])
      .filter((imported) => imported !== feature && !ALLOWED[feature].includes(imported))
      .map((imported) => `${path} → ${imported}`);
  });
  expect(violations).toEqual([]);
});
