import { expect, test } from "vitest";

import { rulesTextLines } from "@/features/catalog/appearance/rules-text";

/** 書体を b（太字）と i（斜体）で書いた、[文字, 書体] の並びにする。記号は <種類 文字> と書く。 */
const read = (text: string) =>
  rulesTextLines(text, "Lu Bu").map((line) =>
    line.map((part) => [
      part.kind === "text" ? part.text : `<${part.kind}${"text" in part ? ` ${part.text}` : ""}>`,
      `${part.bold ? "b" : ""}${part.italic ? "i" : ""}`,
    ]),
  );

test("** を太字、* を斜体として読み、空の行を捨てる", () => {
  expect(read("**Taunt**, **Vigor**\n \n*(To **glimpse**, look.)*")).toEqual([
    [
      ["Taunt", "b"],
      [", ", ""],
      ["Vigor", "b"],
    ],
    [
      ["(To ", "i"],
      ["glimpse", "bi"],
      [", look.)", "i"],
    ],
  ]);
});

test("CARDNAME をカードの名前に替える", () => {
  expect(read("wake up CARDNAME.")).toEqual([[["wake up Lu Bu.", ""]]]);
});

test("空白に隣り合う印と、続けて並ぶ印も読む", () => {
  expect(read("* (fast speed.) *")).toEqual([[[" (fast speed.) ", "i"]]]);
  expect(read("***Equestrian* — On Enter:** go")).toEqual([
    [
      ["Equestrian", "bi"],
      [" — On Enter:", "b"],
      [" go", ""],
    ],
  ]);
  expect(read("Draw**, Banish: ****Gather** twice")).toEqual([
    [
      ["Draw", ""],
      [", Banish: ", "b"],
      ["Gather", "b"],
      [" twice", ""],
    ],
  ]);
});

test("閉じ忘れた印は、次の行に持ち越さない", () => {
  expect(read("*(open\nnext")).toEqual([[["(open", "i"]], [["next", ""]]]);
});

test("条件・コスト・REST を、周りの書体を保って記号にする", () => {
  expect(read("[Class Bonus] [Memory 4+] **(2),  [REST]:** Draw")).toEqual([
    [
      ["<condition Class Bonus>", ""],
      [" ", ""],
      ["<condition Memory 4+>", ""],
      [" ", ""],
      ["<cost 2>", "b"],
      [",  ", "b"],
      ["<rest>", "b"],
      [":", "b"],
      [" Draw", ""],
    ],
  ]);
});

test("条件の終わりに紛れたコロンと空白を除く", () => {
  expect(read("[Class Bonus:]\n[Diana Bonus ]")).toEqual([
    [["<condition Class Bonus>", ""]],
    [["<condition Diana Bonus>", ""]],
  ]);
});

test("数・X・LV と、その足し算をコストとして読む", () => {
  expect(read("(10)(X)(LV)(2+X)(X+Y)").flat()).toEqual([
    ["<cost 10>", ""],
    ["<cost X>", ""],
    ["<cost LV>", ""],
    ["<cost 2+X>", ""],
    ["<cost X+Y>", ""],
  ]);
});

test("補足の括弧と、条件でない [ ] は文字のままにする", () => {
  expect(read("(Draw 2.) [sic]")).toEqual([[["(Draw 2.) [sic]", ""]]]);
});

test("数と POWER・LIFE の間の空白だけを詰める", () => {
  expect(read("+1 [POWER] and +**X** [LIFE], each [POWER]")).toEqual([
    [
      ["+1", ""],
      ["<power>", ""],
      [" and +", ""],
      ["X", "b"],
      ["<life>", ""],
      [", each ", ""],
      ["<power>", ""],
    ],
  ]);
});
