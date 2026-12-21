# frontend の規約

ボードとデッキの設計は [docs/board.md](docs/board.md) にある。

## 置き場所

| 場所                    | 置くもの                                                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------------------------- |
| `app/`                  | アプリを起動するときに組み立てるもの。ルーター・レイアウト・全体の CSS・TanStack Query と i18next の全体の設定 |
| `routes/`               | 画面。URL を読み、features を並べる。ロジックを持たない                                                        |
| `features/<機能>/`      | 業務の区切りごとの domain・hook・コンポーネント                                                                |
| `domain/value-objects/` | 複数の feature と infrastructure が使う value object（ボードやカードの id など）                               |
| `infrastructure/`       | 外とのやり取り。backend の API（`http/`）、collab（`collab/`）、IndexedDB など                                 |
| `components/ui/`        | shadcn の部品                                                                                                  |
| `components/`           | 業務に関わらない自前の部品（ショートカットのキーの表示など）。shadcn の部品を組み合わせて作る                  |
| `lib/`                  | 業務に関わらない小さな関数                                                                                     |
| `hooks/`                | shadcn の部品が使う hook。shadcn が置く場所（`components.json` の `aliases.hooks`）なので動かさない            |
| `public/locales/`       | 画面の文言。言語ごとの `translation.json`（下の「画面の文言」）                                                |

features は画面ごとではなく、業務の区切りごとに分ける。1 つの画面が複数の features を使う。

feature の中は、backend の層に合わせて分ける。使わない場所は作らない。

| 場所              | 置くもの                                                                                                                           |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `domain/`         | その feature の値の型と、規則を持つ純粋な関数（下の「domain」）                                                                    |
| `adapters/`       | 外の形とその feature の値を変換して読み書きするもの（Yjs のドキュメント・クリップボード）と、外から来た値を確かめる zod のスキーマ |
| `components/`     | React のコンポーネント                                                                                                             |
| `appearance/`     | 描き方を決める定数と関数（domain の色の名前ごとの Tailwind のクラス、線の輪郭の SVG の path など）。React を import しない         |
| 直下の `use-*.ts` | hook。domain と adapters をつなぎ、コンポーネントに渡す                                                                            |

- `appearance/` を `components/` の中に置かないのは、hook も使うため（人の色を、ノードの枠の色にする `use-object-flow-nodes.ts`）。コンポーネントのファイルからは、コンポーネント以外を export しない（React の Fast Refresh が効かなくなる）ので、こうした定数と関数は別のファイルに置く。

- feature の `adapters/` に置くのは、その feature の domain の型に変換するもの。`src/infrastructure/` は features を import できないため。どの feature の値も知らずに済むもの（collab につなぐ・backend の API を呼ぶ）は `src/infrastructure/` に置く。
  - `infrastructure/` と名付ける案は退けた。`src/infrastructure/` と同じ名前で別の役目になり、DB やサーバーとのつなぎ込みにも聞こえるため。

テストは backend と同じく、実装のファイルと同じディレクトリの `__tests__/` に置く（`foo.ts` なら `__tests__/foo.test.ts`）。

## 画面の文言

react-i18next を、公式の [Getting started](https://www.i18next.com/react/getting-started) の構成で使う。

- 文言はコードに書かず、`public/locales/<言語>/translation.json` に置き、`useTranslation()` の `t` で引く。キーは文言ではなく意味で付ける。
- 語順は言語で変わるので、訳した語をつなげて文を作らない。文ごとに 1 つのキーにし、値は `{{name}}` で差し込む。数で形が変わる文は `count` を渡す。
- `t` は描くときに呼ぶ。モジュールの定数に訳した文を入れると、言語を替えても変わらない。定数にはキーになる名前だけを持ち、``t(`color.${color}`)`` のように引く。
- 保存してほかの人にも見せる名前（新しい枠・ゲスト）は、作った人の画面の言語で付け、後から訳さない。利用者が付けた名前と区別できないため。
- backend のエラーの文は画面に出さない。日本語だけなので、`infrastructure/http/` で理由の種類に変え、画面が文を選ぶ。
- カードの名前と効果文、開発者向けの例外の文は訳さない。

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

- feature の hook は `features/<機能>/use-*.ts` に置く。TanStack Query を import してよいのは、この hook のファイルと `app/`、テスト（`QueryClientProvider` で包むため）だけ。テストの `QueryClient` は、アプリと同じ設定になるよう `app/query-client.ts` の `createQueryClient` で作る。コンポーネントは hook を呼び、キャッシュのキーや TanStack Query の API を知らない。
- キャッシュのキーは export しない。キャッシュを共有する hook（例: `useCard` と、読んだカードを `useCard` のキャッシュに入れる `useCards`）は 1 つのファイルに置く。
- Suspense を使う hook は、JSDoc に「呼ぶ側が Suspense で囲む」と書く。

## 組み合わせて使う部品

使う側ごとに並べ方や見た目を変えたい部品（例: カードの検索 `features/catalog/components/card-search.tsx` と、絞り込みの欄 `features/catalog/components/search-filter/`）は、shadcn の Combobox と同じく、部品を配って使う側に組ませる。

- 状態を持つ親の部品（`CardSearch`）が context で配り、子の部品（`SearchFilterName`・`CardSearchList` など）がそれを読む。使う側は親で包み、子を好きな場所に並べる。検索欄を上に固定して結果だけをスクロールさせる、といった置き方ができる。
- 子の部品は `className` などの props をそのまま受け取り、見た目を使う側が決められるようにする。一覧は、1 件ずつの描き方を children の関数で受け取る。
- 描く要素の差し替えは、Base UI と同じく `render` で受ける（`useRender` と `mergeProps`）。children で要素を受けると `cloneElement` で props を書き足すことになり、React が勧めない書き方になる。差し替えられるよう、子の部品は要素 1 つを描く。
- 配る部品は見た目を持たない。既定の要素は素の `input`・`button`・`div` などにし、shadcn の部品は使う側が `render` で当てる。
- Combobox・ToggleGroup・Checkbox のように根が要素でない部品で組む欄は、`render` では差し替えられない。配る部品は、その根に渡す props（`value`・`onValueChange` など）を children の関数に渡し、使う側が根に広げる（例: `features/catalog/components/search-filter/choice.tsx` の `SearchFilterChoice`）。
- キーボードで選ばせたいときは、使う側が Base UI の Autocomplete で組む（例: `features/canvas/components/add-card-panel.tsx`）。配る側に Autocomplete 用の部品は置かない。Autocomplete は検索欄の値を自分の Root で持つので、検索欄を `render` で差し替えるだけでは動かず、Root の `value` と `onValueChange` を `useCardSearchFilter` の名前の条件につなぐ。
- 部品は、一緒に使う部品の組（一覧と 1 枚、前へと次へ、など）ごとに 1 ファイルで `features/<機能>/components/` に置く。部品が増えると 1 つのファイルでは見通せなくなるため。同じ役目の部品が多いとき（絞り込みの欄）は、サブディレクトリにまとめる。複数のファイルが使う定数と関数（レアリティの書き方など）は、部品のファイルから export できないので `appearance/` に置く。
- context と、それを読む hook は `features/<機能>/use-*.ts` に置く。部品と hook を 1 つのファイルから export すると、React の Fast Refresh が効かない。hook は、配った部品で足りないときに使う側が自分で部品を作るために export する。
- 打つたびに変わる値（名前を含む検索の条件）は、ほかの状態と別の context に入れる。同じ context に入れると、1 文字打つたびに一覧の全部の項目が描き直される。
- 親は何を読むか（問い合わせ）だけを context に入れ、結果は読まない。結果は、それを使う子が Suspense の hook で読む。親が結果を読むと、親が止まって下が全部止まり、検索欄まで読み込み中の表示に替わる。
- 使う側は、結果を使う子だけを `<Suspense>` で囲み、検索欄は囲みの外に置く。囲み忘れると外の Suspense まで止まるので、止まる子は JSDoc に「読み込み中は止まる」と書く。
- 前の結果を出したまま次を読むには、親が問い合わせの値を `useDeferredValue` で遅らせる。`useDeferredValue` は `Object.is` で比べるので、問い合わせのオブジェクトではなく文字列や数を遅らせる。
- 見せ方の違い（例: ページ送りと無限スクロール）は、親の prop（`mode`）で選ばせる。読む hook は見せ方によらず 1 つにする。見せ方で呼ぶ hook を替えると、hook を条件で呼ぶことになる。その見せ方に合わない子を置いたら例外を投げる。置いても何もしない部品になり、置き間違いに気づけないため。

## features の依存

依存は一方向にし、循環させない。feature ごとに import してよい feature を `src/features/__tests__/dependencies.test.ts` に書き、テストで確かめる。feature を足したら、そこにも足す。

- features 同士の import を禁止して routes で組み合わせる案（Bulletproof React）は退けた。キャンバスのカードは React Flow の `nodeTypes` の奥で描かれ、routes から差し込めないため。

## domain

- `features/<機能>/domain/` には、frontend が正本を持つ値（キャンバスなど Yjs のドキュメント）の型と、その規則を持つ純粋な関数を置く。
  - backend が正本を持つ値（ボード・カード）の feature には作らない。規則は backend の集約が守らせ、frontend はコマンドを送って結果を表示するだけにする。
- Yjs の値には集約の class を作らない。Yjs は届いた変更をすべて取り込むので書くときに断れず、手元で規則を確かめて書いても、他人の変更と合わせた結果が規則を破りうるため。代わりに次の 2 種類の関数を置く。
  - 解釈する関数: 合わせた後の生の値を、規則を守った形に読み替える（例: 親の枠がなければ、枠の外にあるとみなす）。規則を守らせるのはこの関数。
  - 何を書くか決める関数: 今の値と操作から、書く値の一覧を返す。手元で規則に合わない操作はここで断る。合わせた後の結果までは保証しない。
  - 生の値と読み替えた値は、別々の型にする（canvas では `RawCanvas` と `Canvas`）。読み替えた値は、描くのに都合のよい形にしてよい。canvas では、カードが枠の id を持つ代わりに、枠がカードの id の配列を並ぶ順に持つ。生の値は hook の外に出さず、コンポーネントには読み替えた値だけを渡す。生の値のまま判断すると、規則を破った状態の扱いが呼ぶ場所ごとにばらつくため。
  - 何を書くか決める関数は生の値を受け取り、中で読み替えて判断する。書く値は生の値に対して決まる（重なり順を、読み替えた値が持たない z と比べる、など）ため。
  - コンポーネントは書く操作を、`useCanvas` が返す操作の関数（`edit`）で頼む。コマンドを作るのはその関数だけで、hook が書く直前に Yjs から読んだ値で何を書くか決める。コマンドには id と位置だけを入れ、読み替えた値は入れない。描いた後に他人の変更が届いていても、書く直前の値で決めるため。
    - 例外は、まだキャンバスにないもの。貼り付けるものは、クリップボードから読んだ生の値をそのまま入れる。右のパネルからドラッグしてきたカードは、離したときに振った id を入れる。枠の新しい名前は打った文字列を、枠の色・横の枚数・並び順は選んだ値を、作る枠の名前は画面の言語で付けた文字列を入れる。
- 生の値・読み替えた値・何を書くか決める関数が多い feature は、domain の中をディレクトリに分ける。canvas では次のとおり。どのディレクトリも使う型と定数（id・位置・カードの大きさと枠の中の並べ方）は domain の直下に置く。
  - `raw/`: 生の値の型と、生の値に当てる変更・重なり順の z
  - `canvas/`: 読み替えた値の型と、読み替える関数・探す関数
  - `commands/`: コマンドと、何を書くか決める関数。ドラッグ中に離した後の形を見せる関数（`dropPreview`）は、離したときの判定とずれないよう、離す関数と同じファイルに置く
  - `clipboard/`: コピーするものを生の形にし、貼り付けるものに新しい id を振る関数
- キャンバスに書く操作は、規則のないもの（値を置き換えるだけのもの）もコマンドにして `decide` を通す。書く道筋を 1 つにし、後から規則を足すときに置き場所を移さずに済ませるため。
- backend が正本を持つ値（カードの情報）は、使い方で渡し方を分ける。
  - 表示にだけ使うもの（画像・文）は domain を通さない。表示するコンポーネントが id から hook（`useCard`）で読む。表示する項目を増やしても domain を変えずに済ませるため。
  - 規則に使うもの（枠の名前順など）は、domain が要る項目だけを型にし（canvas では `CardCatalog`）、読み替える関数と何を書くか決める関数に引数で渡す。生の値には混ぜない。backend の型は adapters で domain の型に変換し、domain に持ち込まない。
  - 規則に使うものは Suspense で読み終えてから渡し、読み込み中という状態を domain に持ち込まない。domain が扱うのは「ない」（取得元から消えたカード）だけにする。
  - context では渡さない。domain の関数は context を読めず、表示側で共有する置き場所は TanStack Query のキャッシュが担うため。
- domain は `react`・`@xyflow/react`・`yjs`・infrastructure を import しない。Yjs の読み書きは domain の外で行い、domain には素の値を渡す。
- 選択・ズーム・ドラッグ中の位置は domain に入れず、React Flow に持たせる。サーバーから読む値は TanStack Query に持たせる。
