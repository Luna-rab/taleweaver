# collab の規約

ボードの中身（キャンバス）を共同編集するための、Yjs のドキュメントを中継して保存するサーバー（Hocuspocus）。ドキュメントの名前はボードの id。用語は `frontend/docs/board.md` にある。

## 役割

- 中身を解釈しない。キャンバスの規則は frontend が持ち、読むときに解釈する。Yjs は届いた変更をすべて取り込むので、サーバーで書き込みを拒否できないため。
- backend とは別のプロセスで動かす。接続を張り続け、開いているドキュメントをメモリに持つので、出し直しや台数の増やし方が API と違うため。
- 1 つのドキュメントは 1 つのプロセスだけが扱う。2 台にすると、同じドキュメントへの変更が互いに届かない。台数を増やすときは Hocuspocus の Redis 拡張を入れる。
- 今は認証も認可もなく、誰でもどの名前のドキュメントでも開ける。消したボードや、ないボードの id でも開ける。ボードの一覧・持ち主・共有相手は backend に持たせ、`onAuthenticate` で backend の API に「この人はこのボードを編集してよいか」を聞く予定。

## データベース

- backend と同じ Postgres のサーバーの、別のデータベース（`taleweaver_collab`）を使う。collab だけが読み書きし、backend のデータベースは読まない。
  - 同じデータベースでスキーマを分ける案は退けた。drizzle-kit のマイグレーションの記録が backend と混ざらないよう、設定で分け続ける必要があるため。
- 開発では、devcontainer の Postgres が、ボリュームを初めて作るときにデータベースを作る（`.devcontainer/compose.yaml`）。テーブルは `npm run db:migrate` で作る。

## 置き場所

| 場所              | 置くもの                                                 |
| ----------------- | -------------------------------------------------------- |
| `server.ts`       | Hocuspocus の組み立て。保存先は `DocumentStore` で受ける |
| `infrastructure/` | データベースなど、外とのやり取り。`DocumentStore` の実装 |
| `index.ts`        | 設定を読み、組み立てて起動する                           |

backend の層の分け方（domain・application）は使わない。業務の規則を持たないため。テストの置き方と import の書き方は backend と同じ（`__tests__/`、相対パスに `.js`）。
