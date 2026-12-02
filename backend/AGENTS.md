# backend の規約

ドメインの知識は `docs/` にある。

- [取得元（api.gatcg.com）のデータ](docs/gatcg-source.md)
- [Card 集約の設計](docs/card-aggregate.md)
- [CardSet 集約の設計](docs/card-set-aggregate.md)
- [Image 集約の設計](docs/image-aggregate.md)
- [Board 集約の設計](docs/board-aggregate.md)
- [カードを名前で探す](docs/catalog-search.md)

## 層

infrastructure / application / domain / presentation の 4 層に分ける。domain はほかの層に依存しない。

| 層             | 置くもの                                                                                                                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| domain         | `value-objects/`・`aggregates/`・`ports/`（repository などの interface）・`services/`（集約に属さない処理）                                                                                                               |
| application    | `use-cases/`（同期ジョブなど、集約を動かして保存する手順）・`ports/`（unit of work など application が使う interface）・`policies/`（どのイベントでどの仕事を積むか）・`queries/`（API が読む形と、それを読む interface） |
| infrastructure | 取得元の API クライアント、DB の repository と unit of work（domain と application の `ports/` の実装）                                                                                                                   |
| presentation   | hono の API、CLI（`cli/`）                                                                                                                                                                                                |

相対パスの import には `.js` を付ける（`module: NodeNext`）。

## API

- 読むだけの API は、集約の repository を通さず `application/queries/` の interface で読む。一覧で集約を 1 つずつ読むと問い合わせがページの件数だけ増えるのと、応答の形が集約と違うため。
- frontend は hono の RPC（https://hono.dev/docs/guides/rpc ）で呼び、`@taleweaver/backend/api`（`presentation/http/app.ts`）から型を読む。そのため次を守る。
  - ルートはメソッドをつなげて書く。文を分けると型が切れる。
  - 状態コードは `c.json(body, status)` で明示する。`c.notFound()` は応答の型に載らない。
  - `app.ts` から import するのは hono・zod・domain の value object・application の型だけにする。frontend の tsconfig で backend の型を検査するので、node の型や infrastructure を引くと frontend の型検査が通らない。
    - `import type` でも、そのファイルの import を型検査はたどる。use case の型は、実装と分けて実行時の import のないファイルに置く（例: `use-cases/board-command-results.ts`）。
- ルートは URL の最初の区切り（`/cards`・`/boards` など）ごとに `presentation/http/routes/<区切り>.ts` に 1 つ置く。`/boards/:id/members` のように下に増えるものは同じファイルに足す。
  - ルートのファイルは、メソッドをつなげた `new Hono()` を返す `<区切り>Routes(deps)` を export する。deps はそのルートが使うものだけを受ける。
  - `app.ts` は `basePath` と `.route()` をつなぐだけにする。`.route()` もつなげて書く。
  - 複数のルートで使う検証（`validate`・`pageQuery`）だけを `validation.ts` に置く。1 つのルートだけが使う schema やエラーの文言は、そのルートのファイルに置く。
  - ルートのファイルの import の制限は `app.ts` と同じ（下の項目）。
  - テストは `routes/__tests__/<区切り>.test.ts` で、そのルートを直接 `request` する。`app.test.ts` は、パスが各ルートに届くことだけを確かめる。
  - 退けた案: 業務の区切り（カタログ・ボード）でまとめる案は、1 ファイルが複数の URL を持ち `.route()` の前置きを使えないので退けた。ハンドラーをコントローラーの関数に切り出す案は、パスの引数の型を推論できなくなるので退けた（hono の Best Practices）。
- リクエストは `@hono/zod-validator` で確かめ、失敗は `{ error }` の 400 で返す。
- 集約が rejected を返したら `{ error: reason }` の 422 で返す。400（リクエストの形の誤り。frontend の誤り）と分け、使う人が直せる入力の誤りを frontend が見分けられるようにする。
- 版が合わず保存しなかったら（`SaveConflictError`）409 で返す。

## value object

- `value-objects/` に 1 ファイル 1 つ置き、`utils/brand.ts` の `Brand` と `createBrand` で作る。
- 置くのは、ドメインの言葉で名前の付いた値で、全部の値が同じなら同じとみなせるもの。規則があれば `createBrand` に渡す関数で確かめる。
- ドメインの意味を持つ文字列（illustrator・flavor・subtype など）は、確かめる規則がなくても value object にする（`createBrand<X>()` を引数なしで呼ぶ）。
- 関数の引数や戻り値の形として作っただけの型は、value object にせず、その関数のファイルに置く。
- value object を読むだけの副作用のない関数（例: `sameRuling`）は、その value object のファイルに置いてよい。

## エンティティと集約

- エンティティは `aggregates/<集約>/entities/` に 1 ファイル 1 つ置く。ルートのエンティティは集約の名前（例: `Card`）にし、集約の class は `<名前>Aggregate`（例: `CardAggregate`）にする。
- 集約の class は private なコンストラクタで状態を受け取り、1 つのインスタンスは作られたときから 1 つのエンティティに結び付く。インスタンスに送るコマンドが操作（ops）を使う集約だけ、ops も持つ。
- インスタンスが公開するのは、`execute(command)` と、状態を読む `state` だけ。状態を変える操作はどれもコマンドで行う。コマンドは集約ごとに 2 つの union に分ける。
  - `<名前>FactoryCommand`: どのエンティティかを集約が決めるコマンド（照合して見つけたものに結び付けるか、新しく作る）。`static execute(command, ops)` が受け、`BoundDecision`（`aggregates/decision.ts`）を返す。accepted は結び付いた集約も持つ。「作る」か「変える」かでは分けない。`SyncCard` は照合の結果、作ることも変えることも何もしないこともある。
  - `<名前>Command`: 呼ぶ側が決めたエンティティに送るコマンド。インスタンスの `execute(command)` が受け、`Decision` を返す。保存済みのエンティティは `static load(id, ops)` で読んで集約にする。
- 集約の状態を作る操作（照合、id で読む）は集約に置く。application が状態を組み立てて集約に渡すことはしない。
- accepted の events には状態を変えたイベントだけを入れ、空なら変更なし。業務の規則に合わなければ rejected を返す。イベントは状態を変えた事実を表すので、変更なしや拒否をイベントにしない。
- 状態の変化はどれもイベントで表し、購読する処理がまだないイベントも出す。イベントのない変化が起きたら、集約の誤りとして例外を投げる。
- イベントは DB に残さない。application は集約を保存したのと同じトランザクションで `policies/subscriptions.ts` の `publish` を呼び、イベントをログに出して、ポリシーが求める仕事だけを `policy_jobs` に積む。コミットの後に積むと、その間に落ちたとき仕事が失われる。仕事の payload には id だけを載せ、処理するときに今の状態を読む。
  - 残さない理由: 仕事を流すのはキューが担い、イベントを読み返す処理がない。厳密な変更履歴や、後から足したポリシーへの埋め戻しが要るなら、イベントを状態の正本にするイベントソーシングを選び直す。
- 積んだ仕事は、API と同じプロセスの中のワーカー（`presentation/worker/`）が処理する。コンテナを 1 つにするため。きっかけは、仕事を積んだトランザクションが送る Postgres の NOTIFY と、60 秒ごとの見回り。試し直しを待つ仕事と、押さえる時間が切れた仕事には通知が来ないので、見回りは省けない。
  - コンテナでは node を PID 1 として直接起動する。`npm run` を挟むと、`docker stop` の SIGTERM が node に届かないことがある。
- application は、accepted の events が空でなければ集約の `state` を `repository.save` に渡す。static な `execute` の結果なら `decision.aggregate.state`、インスタンスの `execute` なら送った集約の `state`。repository は upsert する。
  - 行を消すイベント（`BoardDeleted`）のときだけ、`save` ではなく `repository.remove` に渡す。remove も版を比べる。
- ルートのエンティティは楽観ロックの `version` を持つ。集約は読んだ値を引き継ぐだけで、repository の save が読んだときの版と比べて 1 上げ、合わなければ例外を投げる。version が 0 のエンティティは新しい行として版 1 で追加するので、同じエンティティを同時に登録すると、後から保存した方が一意制約（セットは sourceId と略号、カードは面の sourceId と slug）に当たる。unit of work はこれを `UniqueKeyConflictError` に変え、同期はその集約だけを飛ばして warn に記録する。
- 1 つのトランザクションでは 1 つの集約だけを変え、保存したらインスタンスは捨てる。続けて変えるときは `load` し直す。インスタンスの版は保存しても上がらないので、使い回すと次の保存が版の不一致で例外になる。
- 状態の値は、主キーも時刻も保存の前にアプリケーションが決める。DB の列には既定値を置かない。書いた `state` がそのまま DB の行と同じになり、書き込みの API が保存した `state` から view を組み立てて返せる（読み直さない）。
  - 主キーは `IdGenerator` が UUID v7 で振り、イベントに載せる。
  - 時刻は use case か policy が `now()` で決めてコマンドに載せる（`at` など）。集約は時計を読まない。
  - 集約の状態でない `policy_jobs` の列（試した回数、拾う時刻、積んだ時刻）は、キューが決める値なので既定値のまま残す。

### 照合を集約に置く理由

DDD のトリレンマ（[参考](https://zenn.dev/kawasima/articles/souther-ddd-trilemma)）では、完全性（業務の判断をすべてドメインに置く）・純粋性（I/O をしない）・性能（判断に要るものだけを読む）の 3 つのうち 2 つしか同時に満たせない。

- 完全性と性能を取る。照合は集約に置き、判断に要ることだけを ops に問い合わせる。
- 純粋性はドメインから見た範囲で保つ。ops の答えを入力とみなせば、判断はその答えだけで決まる。実行の全体が純粋であることは求めない。
- 技術的な失敗（DB の障害や、版が合わない `OptimisticLockError`）は `Decision` にせず、例外のまま投げる。
- 退けた案:
  - 照合を domain service に置く。照合の規則と作成の規則が 2 か所に分かれる。
  - 先に全部を読んで集約に渡す。判断に使わないものまで読む。
  - application で分岐する。判断がドメインの外に漏れる。

## 検証と失敗の扱い

| 起きたこと                                                      | どこで確かめるか                      | 扱い                                                                 |
| --------------------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------- |
| 外から来た値の形（型・必須項目）が合わない                      | presentation と infrastructure の zod | そのデータを飛ばして報告する                                         |
| DB から読んだ行が、形か業務の規則に合わない                     | repository と query の zod            | `CorruptRowError`（`infrastructure/db/rows/corrupt-row.ts`）を投げる |
| 仕事の payload が合わない                                       | 仕事を処理する policy の zod          | 例外を投げ、その仕事だけを失敗させる                                 |
| 業務の規則に合わない                                            | value object と集約                   | `RuleViolation` を投げ、集約が rejected を返す。残りの処理は続ける   |
| 手順の誤り（前提のデータがない、集約の使い方の誤り）、DB の障害 | —                                     | `Error` のまま投げる。業務の結果ではないため                         |

TypeScript の外から来た値（API のリクエスト・取得元の応答・DB の行・仕事の payload）は、自分たちが書いたものでも信用せず、zod で確かめてから value object にする。`as` で型だけを付けない。

- 業務の規則は zod に書かない。2 か所に書くとずれるため。zod は形を確かめ、`.transform(CardName)` のように value object のコンストラクタを呼んで規則を確かめさせる。
- DB の表の行の schema は `infrastructure/db/rows/` に集約ごとに置き、repository と query が使い回す。1 つの問い合わせだけが選ぶ列の組の schema は、その問い合わせの隣に置く。
- DB の行が規則に合わないときに `RuleViolation` のままにしないのは、同期の途中で読んだ行が壊れていると、集約がそれを「取得元のデータが規則に合わない」拒否に変えてしまうため。
- value object の規則を厳しくすると、保存済みの行が読めなくなる。規則を変えるときは、先に DB の行を直す。
- 取得元の表記の揺れは infrastructure で直してから domain に渡す。

## テスト

- テストは、実装のファイルと同じディレクトリの `__tests__/` に置く（`foo.ts` なら `__tests__/foo.test.ts`）。規則が 1 行ずつしかない value object は、数や文字列ごとに 1 つのファイルにまとめてよい。
- 分岐を通すだけでなく、規則の境界の値（0、負の数、空の文字列、上限のちょうど上など）を受け付けるか拒否するかを確かめる。境界を確かめないと、比べ方を変えた変化を Stryker で見落とす。
- 分岐（C1）の網羅率 100% を目指す。`npm run test:coverage` で測り、`node scripts/uncovered-branches.mjs <パスの一部>` で通っていない分岐を行ごとに出す。
- 型で起きないと分かっている分岐（網羅した switch の `assertNever` など）は、テストを書かずに `/* v8 ignore next -- @preserve <理由> */` で外す。`@preserve` を付けないと、vitest が TypeScript を変換するときにコメントを消して効かない。
- 振る舞いを確かめないテストは書かない。設定の値をそのまま比べるテストや、ログの文言を一字一句比べるテストは、網羅率が上がっても書かない。
- DB を使うテストは、`__tests__/helpers/test-database.ts` の `createTestDatabase` で、そのテストだけの DB を作る。テストを並べて動かしても行が混ざらない。TEST_DATABASE_URL の DB を使い、開発用の DATABASE_URL にはつながない。
- テストを動かすには、DB を使わないテストだけを選んだときも Postgres と TEST_DATABASE_URL（なければ `.env.development` から読む）が要る。マイグレーションを当てたテンプレートの DB を、vitest の globalSetup が毎回用意するため。
- `npm run test:mutation`（Stryker）で、テストが実装の変化を見落とさないかを確かめる。TypeScript 7 には Stryker が使う compiler API がないので、型検査の checker は使わない。型で起きない変化が生き残ることがある。
