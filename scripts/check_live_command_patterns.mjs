import fs from "node:fs";

const source = fs.readFileSync(new URL("../frontend/script.js", import.meta.url), "utf8");
const line = source.split(/\r?\n/).find((item) => /^\s*endCall:\s*\//.test(item));
if (!line) throw new Error("endCall matcher not found");
const match = line.match(/endCall:\s*\/(.*)\/u,/);
if (!match) throw new Error("Could not read endCall matcher");
const endCall = new RegExp(match[1], "u");

function route(text) {
  const phrase = text.normalize("NFKC").toLowerCase()
    .replace(/[\u064b-\u065f\u0670ـ]/gu, "")
    .replace(/[أإآٱ]/gu, "ا").replace(/ة/gu, "ه")
    .replace(/[،,.!؟?]/gu, " ").trim().replace(/\s+/gu, " ")
    .replace(/^(?:(?:يا بصير|بصير|لو سمحتي?|من فضلك|تكفى|تكفين|please|(?:hey )?(?:basir|baseer)) )+/u, "")
    .replace(/^(?:could you |can you |please )/u, "")
    .replace(/ (?:لو سمحتي?|من فضلك|تكفى|تكفين|please)$/u, "");

  if (/^(?:كيف|وش|ايش|هل|متى|وين|ليش|لماذا|وشلون|شلون|كم|من|ماذا|ما معنى)(?:\s|$)/u.test(phrase) ||
      /^(?:how|what|why|when|where|who|which|is|are|do|does|did|don't|do not|not|never)\b/u.test(phrase) ||
      /^(?:لا(?:\s|$)|لات|ما ت|لا تق|لا تطف|لا تشغل|لا تنهي)/u.test(phrase) ||
      /\b(?:is that|does the|what|how|why|when|where)\b/u.test(phrase) ||
      /(?:وش معنى|وش قدامي|صف لي|هل هذا|كيف اسوي|كيف اطفي)/u.test(phrase)) return null;
  return endCall.test(phrase) ? "endCall" : null;
}

const cases = [
  ["بصير، خلاص انهي المكالمة", true],
  ["بصير خلاص انهي المكالمة", true],
  ["خلاص انهي المكالمة", true],
  ["طيب خلاص اقفلي المكالمة", true],
  ["اقفلي الخط", true],
  ["hang up", true],
  ["end the call", true],
  ["كيف انهي المكالمة؟", false],
  ["هل انهي المكالمة؟", false],
  ["لا تنهي المكالمة", false],
  ["لا تقفل المكالمة", false],
  ["وش قدامي؟", false],
  ["خلاص كيف اطفي الكاميرا؟", false],
];
for (const [phrase, expected] of cases) {
  const actual = route(phrase) === "endCall";
  if (actual !== expected) throw new Error(`Unexpected classification for: ${phrase}`);
}
console.log(`PASS: ${cases.length} end-call command/question/negation cases`);
