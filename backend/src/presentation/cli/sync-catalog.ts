// 取得元の全カードとセットを DB に取り込み、イベントから仕事を積んだところで終わる。
// 終了コードは、ほかの書き込みとぶつかって保存しなかった集約があるか例外で止まれば 1、それ以外は 0。
// 拒否は取得元のデータが規則に合わないだけで、同期は最後まで進むので 0 にする。

import { syncCatalog } from "../../application/use-cases/sync-catalog.js";
import { runCli } from "../wiring.js";

await runCli(
  (deps) => syncCatalog(deps.syncCatalog),
  (summary) => summary.sets.conflicted + summary.cards.conflicted > 0,
  "同期が止まった",
);
