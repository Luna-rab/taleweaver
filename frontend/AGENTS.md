# frontend の規約

ボードとデッキの設計は [docs/board.md](docs/board.md) にある。

## 置き場所

| 場所                    | 置くもの                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| `app/`                  | アプリを起動するときに組み立てるもの。ルーター・レイアウト・全体の CSS・TanStack Query の全体の設定 |
| `routes/`               | 画面。URL を読み、features を並べる。ロジックを持たない                                             |
| `features/<機能>/`      | 業務の区切りごとの domain・hook・コンポーネント                                                     |
| `domain/value-objects/` | 複数の feature と infrastructure が使う value object（ボードやカードの id など）                    |
| `infrastructure/`       | 外とのやり取り。backend の API（`http/`）、collab（`collab/`）、IndexedDB など                      |
| `components/ui/`        | shadcn の部品                                                                                       |
| `lib/`                  | 業務に関わらない小さな関数                                                                          |

features は画面ごとではなく、業務の区切りごとに分ける。1 つの画面が複数の features を使う。

テストは backend と同じく、実装のファイルと同じディレクトリの `__tests__/` に置く（`foo.ts` なら `__tests__/foo.test.ts`）。

## value object

- id など、取り違えると困る値は Branded Type にし、`lib/brand.ts` の `createBrand` で作る関数と同じ名前で置く（backend と同じ書き方）。
- 置き場所は、どこから import されるかで決める。

  | 置き場所                  | 置くもの                                                  | 例                                                                                                    |
  | ------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
  | `domain/value-objects/`   | 複数の feature か infrastructure が使うもの               | `BoardId`（board・canvas・`infrastructure/http`）、`CardId`（catalog・canvas・`infrastructure/http`） |
  | `features/<機能>/domain/` | その feature の中だけで使うもの。feature の外には出さない | `CanvasObjectId`（canvas の中で振り、Yjs のドキュメントにだけ書く）                                   |
  - feature の domain に置いたものを、ほかの feature や infrastructure が使い始めたら、`domain/value-objects/` に移す。feature の domain に置いたままだと、使う側がその feature を import することになる。feature 同士の依存の向き（`features/__tests__/dependencies.test.ts`）に逆らうことがあり、infrastructure は features を import できない。
  - backend の API に出てくる id（backend と同じ値を表すもの）は、使う feature が 1 つでも `domain/value-objects/` に置く。`infrastructure/http` が必ず使うため。
  - `domain/value-objects/` のファイルは `lib/` と `@taleweaver/backend/api` の型だけを import する。features・infrastructure を import すると、どこからでも import できる場所でなくなる。

- backend と同じ値を表すもの（例: `BoardId`）は、型を `@taleweaver/backend/api` から import し、作る関数だけを frontend で `createBrand` から作る。frontend で型を宣言し直すと、名前の書き間違いや backend での改名で、API の応答に入っている value object と別の型になる。
  - backend の作る関数は使わない。backend の value object のファイルが frontend のバンドルに入り、それが Node の機能を import したときに frontend のビルドが壊れるため。backend は型だけを公開する。
- frontend だけの value object も、backend の `Brand`（`lib/brand.ts`）で作る。
- 外から来た文字列（URL・Yjs のドキュメント）は、境界で確かめてから value object にする。内側の関数は value object で受ける。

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

- `features/<機能>/domain/` には、frontend が正本を持つ値（キャンバスなど Yjs のドキュメント）の型と、その規則を持つ純粋な関数を置く。
  - backend が正本を持つ値（ボード・カード）の feature には作らない。規則は backend の集約が守らせ、frontend はコマンドを送って結果を表示するだけにする。
- Yjs の値には集約の class を作らない。Yjs は届いた変更をすべて取り込むので書くときに断れず、手元で規則を確かめて書いても、他人の変更と合わせた結果が規則を破りうるため。代わりに次の 2 種類の関数を置く。
  - 解釈する関数: 合わせた後の生の値を、規則を守った形に読み替える（例: 親の枠がなければ、枠の外にあるとみなす）。規則を守らせるのはこの関数。
  - 何を書くか決める関数: 今の値と操作から、書く値の一覧を返す。手元で規則に合わない操作はここで断る。合わせた後の結果までは保証しない。
- 規則のない操作（値を置き換えるだけのもの）の関数は domain に置かず、Yjs に書く側で値を組み立てる。
- domain は `react`・`@xyflow/react`・`yjs`・infrastructure を import しない。Yjs の読み書きは domain の外で行い、domain には素の値を渡す。
- 選択・ズーム・ドラッグ中の位置は domain に入れず、React Flow に持たせる。サーバーから読む値は TanStack Query に持たせる。
