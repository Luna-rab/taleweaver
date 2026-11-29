// coverage/coverage-final.json から、通っていない分岐と関数を「ファイル:行」で一覧にする。
// 引数にパスの一部を渡すと、そのファイルだけに絞る。`npm run test:coverage` の後に実行する。
import { readFileSync } from "node:fs";
import { relative } from "node:path";

const filter = process.argv[2] ?? "";
const coverage = JSON.parse(readFileSync("coverage/coverage-final.json", "utf8"));

const lines = Object.entries(coverage)
  .filter(([file]) => file.includes(filter))
  .flatMap(([file, data]) => {
    const name = relative(process.cwd(), file);
    const branches = Object.entries(data.b).flatMap(([id, counts]) =>
      counts.flatMap((count, i) => {
        if (count > 0) return [];
        const { type, locations, loc } = data.branchMap[id];
        // if の else 側のように、書かれていない分岐は位置を持たないので、分岐の全体の位置を使う。
        const line = locations[i]?.start.line ?? loc.start.line;
        return [`${name}:${line} 分岐（${type} の ${i + 1} 番目）`];
      }),
    );
    const functions = Object.entries(data.f)
      .filter(([, count]) => count === 0)
      .map(([id]) => {
        const { name: fn, loc } = data.fnMap[id];
        return `${name}:${loc.start.line} 関数 ${fn}`;
      });
    return [...branches, ...functions];
  });

console.log(lines.length === 0 ? "通っていない分岐と関数はない" : lines.join("\n"));
