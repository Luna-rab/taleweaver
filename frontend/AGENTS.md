# frontend の規約

ボードとデッキの設計は [docs/board.md](docs/board.md) にある。

## 置き場所

| 場所               | 置くもの                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------- |
| `app/`             | アプリを起動するときに組み立てるもの。ルーター・レイアウト・全体の CSS・TanStack Query の全体の設定 |
| `routes/`          | 画面。URL を読み、features を並べる。ロジックを持たない                                             |
| `features/<機能>/` | 業務の区切りごとの domain・hook・コンポーネント                                                     |
| `infrastructure/`  | 外とのやり取り。backend の API（`http/`）、collab（`collab/`）、IndexedDB など                      |
| `components/ui/`   | shadcn の部品                                                                                       |
| `lib/`             | 業務に関わらない小さな関数                                                                          |

features は画面ごとではなく、業務の区切りごとに分ける。1 つの画面が複数の features を使う。

テストは backend と同じく、実装のファイルと同じディレクトリの `__tests__/` に置く（`foo.ts` なら `__tests__/foo.test.ts`）。

## infrastructure

- React も TanStack Query も知らない関数にする。backend の API は async 関数、collab はドキュメントを開いて閉じる関数を返す関数にする。
- backend の API は hono の RPC で呼び、通信は ky で行う。応答の型は backend の `AppType` から取り、frontend で書き直さない。
- 業務上ありうる応答（例: カードがない 404）は `null` などの値で返し、それ以外は例外にする。
- 試し直しは ky だけが行う。TanStack Query では試し直さない。

## hook と TanStack Query

- feature の hook は `features/<機能>/use-*.ts` に置く。TanStack Query を import してよいのは、この hook のファイルと `app/` だけ。コンポーネントは hook を呼び、キャッシュのキーや TanStack Query の API を知らない。
- キャッシュのキーは export しない。キャッシュを共有する hook（例: `useCard` と、読んだカードを `useCard` のキャッシュに入れる `useCards`）は 1 つのファイルに置く。
- Suspense を使う hook は、JSDoc に「呼ぶ側が Suspense で囲む」と書く。

## features の依存

依存は一方向にし、循環させない。feature ごとに import してよい feature を `src/features/__tests__/dependencies.test.ts` に書き、テストで確かめる。feature を足したら、そこにも足す。

- features 同士の import を禁止して routes で組み合わせる案（Bulletproof React）は退けた。キャンバスのカードは React Flow の `nodeTypes` の奥で描かれ、routes から差し込めないため。

## domain

- `features/<機能>/domain/` には、業務の規則を持つ純粋な関数と型だけを置く。規則を持たない feature には作らない。
- domain は `react`・`@xyflow/react`・`yjs`・infrastructure を import しない。Yjs の読み書きは domain の外で行い、domain には素の値を渡す。
- 選択・ズーム・ドラッグ中の位置は domain に入れず、React Flow に持たせる。サーバーから読む値は TanStack Query に持たせる。
