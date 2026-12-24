import { expect, test } from "vitest";

import { rulesTextLines } from "@/features/catalog/appearance/rules-text";

/** 書体を b（太字）と i（斜体）で書いた、[文字, 書体] の並びにする。 */
const read = (text: string) =>
  rulesTextLines(text, "Lu Bu").map((line) =>
    line.map(({ text: run, bold, italic }) => [run, `${bold ? "b" : ""}${italic ? "i" : ""}`]),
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
  expect(read("(3)**, Banish: ****Gather** twice")).toEqual([
    [
      ["(3)", ""],
      [", Banish: ", "b"],
      ["Gather", "b"],
      [" twice", ""],
    ],
  ]);
});

test("閉じ忘れた印は、次の行に持ち越さない", () => {
  expect(read("*(open\nnext")).toEqual([[["(open", "i"]], [["next", ""]]]);
});
