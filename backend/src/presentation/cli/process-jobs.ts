// 積まれた仕事を、拾えるものがなくなるまで処理する。API のプロセスを起動せずに処理するときに使う。
// 終了コードは、失敗した試行があるか例外で止まれば 1、それ以外は 0。後で試し直す仕事があっても 1 にする。

import { processJobs } from "../../application/use-cases/process-jobs.js";
import { runCli } from "../wiring.js";

await runCli(
  (deps) => processJobs(deps.processJobs),
  (summary) => summary.retrying + summary.failed > 0,
  "仕事の処理が止まった",
);
