import { prepareTemplate } from "./test-database.js";

/** DB を使うテストが作る DB の元になる、マイグレーションを当てたテンプレートを用意する。 */
export default async function setup(): Promise<void> {
  await prepareTemplate();
}
