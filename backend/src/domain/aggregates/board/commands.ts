/** static な execute が受けるコマンド。Factory として、新しいボードに結び付いた集約を返す。 */
export type BoardFactoryCommand = CreateBoard;

/** 1 つのボードに結び付いた集約のインスタンスに送るコマンド。保存済みのボードは load で集約にする。 */
export type BoardCommand = RenameBoard | DeleteBoard;

/** name は利用者が入れた値のまま渡す。前後の空白は集約が除く。 */
export type CreateBoard = { readonly type: "CreateBoard"; readonly name: string };

/** name は利用者が入れた値のまま渡す。前後の空白は集約が除く。 */
export type RenameBoard = { readonly type: "RenameBoard"; readonly name: string };

export type DeleteBoard = { readonly type: "DeleteBoard" };
