const CHO = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
const JUNG = ["ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ", "ㅙ", "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ"];
const JONG = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

const DOUBLE: Record<string, string> = { ㄱㄱ: "ㄲ", ㄷㄷ: "ㄸ", ㅂㅂ: "ㅃ", ㅅㅅ: "ㅆ", ㅈㅈ: "ㅉ" };
const VOWEL: Record<string, string> = { ㅗㅏ: "ㅘ", ㅗㅐ: "ㅙ", ㅗㅣ: "ㅚ", ㅜㅓ: "ㅝ", ㅜㅔ: "ㅞ", ㅜㅣ: "ㅟ", ㅡㅣ: "ㅢ" };
const JONG2: Record<string, string> = {
  ㄱㅅ: "ㄳ",
  ㄴㅈ: "ㄵ",
  ㄴㅎ: "ㄶ",
  ㄹㄱ: "ㄺ",
  ㄹㅁ: "ㄻ",
  ㄹㅂ: "ㄼ",
  ㄹㅅ: "ㄽ",
  ㄹㅌ: "ㄾ",
  ㄹㅍ: "ㄿ",
  ㄹㅎ: "ㅀ",
  ㅂㅅ: "ㅄ",
};
const SPLIT: Record<string, [string, string]> = {
  ㄳ: ["ㄱ", "ㅅ"],
  ㄵ: ["ㄴ", "ㅈ"],
  ㄶ: ["ㄴ", "ㅎ"],
  ㄺ: ["ㄹ", "ㄱ"],
  ㄻ: ["ㄹ", "ㅁ"],
  ㄼ: ["ㄹ", "ㅂ"],
  ㄽ: ["ㄹ", "ㅅ"],
  ㄾ: ["ㄹ", "ㅌ"],
  ㄿ: ["ㄹ", "ㅍ"],
  ㅀ: ["ㄹ", "ㅎ"],
  ㅄ: ["ㅂ", "ㅅ"],
  ㄲ: ["ㄱ", "ㄱ"],
  ㅆ: ["ㅅ", "ㅅ"],
};

const UNDO_CHO: Record<string, string> = { ㄲ: "ㄱ", ㄸ: "ㄷ", ㅃ: "ㅂ", ㅆ: "ㅅ", ㅉ: "ㅈ" };
const UNDO_JUNG: Record<string, string> = { ㅘ: "ㅗ", ㅙ: "ㅗ", ㅚ: "ㅗ", ㅝ: "ㅜ", ㅞ: "ㅜ", ㅟ: "ㅜ", ㅢ: "ㅡ" };
const JUNG_SET = new Set(JUNG);

const CHO_SET = new Set(CHO);

export function isConsonant(key: string) {
  return CHO_SET.has(key);
}

export function isVowel(key: string) {
  return JUNG_SET.has(key);
}

function syllable(cho: string, jung: string, jong = "") {
  const ci = CHO.indexOf(cho);
  const vi = JUNG.indexOf(jung);
  const fi = JONG.indexOf(jong);
  if (ci < 0 || vi < 0 || fi < 0) return cho + jung + jong;
  return String.fromCharCode(0xac00 + (ci * 21 + vi) * 28 + fi);
}

type Block =
  | { kind: "cho"; cho: string }
  | { kind: "cv"; cho: string; jung: string }
  | { kind: "cvf"; cho: string; jung: string; jong: string };

function blockText(block: Block) {
  if (block.kind === "cho") return block.cho;
  if (block.kind === "cv") return syllable(block.cho, block.jung);
  return syllable(block.cho, block.jung, block.jong);
}

export function createComposer() {
  let committed = "";
  let block: Block | null = null;

  const commit = () => {
    if (!block) return;
    committed += blockText(block);
    block = null;
  };

  return {
    text() {
      return committed + (block ? blockText(block) : "");
    },
    clear() {
      committed = "";
      block = null;
    },
    backspace() {
      if (!block) {
        if (!committed) return;
        committed = committed.slice(0, -1);
        return;
      }
      if (block.kind === "cvf") {
        const split = SPLIT[block.jong];
        block = split
          ? { kind: "cvf", cho: block.cho, jung: block.jung, jong: split[0] }
          : { kind: "cv", cho: block.cho, jung: block.jung };
        return;
      }
      if (block.kind === "cv") {
        const previous = UNDO_JUNG[block.jung];
        block = previous ? { kind: "cv", cho: block.cho, jung: previous } : { kind: "cho", cho: block.cho };
        return;
      }
      const previous = UNDO_CHO[block.cho];
      block = previous ? { kind: "cho", cho: previous } : null;
    },
    input(key: string) {
      if (!isConsonant(key) && !isVowel(key)) {
        commit();
        committed += key;
        return;
      }
      if (isConsonant(key)) {
        if (!block) {
          block = { kind: "cho", cho: key };
          return;
        }
        if (block.kind === "cho") {
          const doubled = DOUBLE[block.cho + key];
          if (doubled) block = { kind: "cho", cho: doubled };
          else {
            commit();
            block = { kind: "cho", cho: key };
          }
          return;
        }
        if (block.kind === "cv") {
          if (JONG.includes(key)) block = { kind: "cvf", cho: block.cho, jung: block.jung, jong: key };
          else {
            commit();
            block = { kind: "cho", cho: key };
          }
          return;
        }
        const joined = JONG2[block.jong + key] ?? (JONG.includes(DOUBLE[block.jong + key] ?? "") ? DOUBLE[block.jong + key] : "");
        if (joined && JONG.includes(joined)) {
          block = { kind: "cvf", cho: block.cho, jung: block.jung, jong: joined };
          return;
        }
        commit();
        block = { kind: "cho", cho: key };
        return;
      }
      if (!block) {
        committed += key;
        return;
      }
      if (block.kind === "cho") {
        block = { kind: "cv", cho: block.cho, jung: key };
        return;
      }
      if (block.kind === "cv") {
        const joined = VOWEL[block.jung + key];
        if (joined) block = { kind: "cv", cho: block.cho, jung: joined };
        else {
          commit();
          committed += key;
        }
        return;
      }
      const split = SPLIT[block.jong];
      const stay = split ? split[0] : "";
      const nextCho = split ? split[1] : block.jong;
      block = stay
        ? { kind: "cvf", cho: block.cho, jung: block.jung, jong: stay }
        : { kind: "cv", cho: block.cho, jung: block.jung };
      commit();
      block = { kind: "cv", cho: nextCho, jung: key };
    },
  };
}

export function typeHangul(keys: string) {
  const composer = createComposer();
  for (const key of keys) composer.input(key);
  return composer.text();
}
