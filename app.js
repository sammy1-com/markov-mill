// markov-mill: word-level Markov chain text generator.

const SAMPLE = `Every morning before the shops open, the fishing boats of Halden Quay come back through the narrow gap in the sea wall. The first one is always the green trawler owned by old Marta Voss, who has been landing mackerel and crab on the same stretch of stone since before the lighthouse was painted white. Gulls follow her in a noisy cloud, and the men on the pier pretend not to watch them.

The town itself is little more than three streets stacked up a steep hill. At the bottom is the harbour, with its smell of tar and diesel and wet rope. In the middle is the market square, where a baker sells warm rolls from a window barely wider than a door. At the top stands the school, and from its yard you can see the whole bay, the islands beyond it, and on clear days the thin grey line of the mainland.

In winter the wind comes straight off the water and the ferry stops running for weeks at a time. People stay in and mend nets, or sit in the back room of the Anchor and argue about the price of fuel. Nobody minds very much. The tide still comes in twice a day, the bell on the old buoy still rings when the swell rises, and somebody always leaves a lantern burning in the window of the harbour office.

In summer the place changes. Visitors arrive on the afternoon ferry with sunhats and cameras, and the children of the town sell them paper bags of cockles and hand-drawn maps that mostly lead to the ice cream stall. By evening the quay is quiet again. The boats rock gently against their tyres, the nets dry in the last light, and Marta Voss sits on an upturned crate, counting the day's money twice, just to be sure.`;

// small seeded PRNG (mulberry32) so a seed gives repeatable output
function makeRandom(seedText) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) {
    h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tokenize(text) {
  return text.split(/\s+/).filter(Boolean);
}

// Map each run of `order` words to the list of words seen after it.
// Also remember which states begin a sentence (first word of the text, or
// the word after one ending in . ! or ?).
function buildChain(words, order) {
  const next = new Map();
  const starts = [];
  for (let i = 0; i + order < words.length; i++) {
    const key = words.slice(i, i + order).join(" ");
    if (!next.has(key)) next.set(key, []);
    next.get(key).push(words[i + order]);
    if (i === 0 || /[.!?]["')]*$/.test(words[i - 1])) starts.push(key);
  }
  return { next, starts };
}

function generate(words, order, length, sentenceStart, rand) {
  const { next, starts } = buildChain(words, order);
  if (next.size === 0) return { out: [], states: 0, avg: 0 };
  const allKeys = Array.from(next.keys());
  const pool = sentenceStart && starts.length ? starts : allKeys;
  const pick = (list) => list[Math.floor(rand() * list.length)];

  let state = pick(pool).split(" ");
  const out = state.slice();
  while (out.length < length) {
    const options = next.get(state.join(" "));
    if (!options) {
      // dead end (the last words of the source): jump somewhere new
      state = pick(pool).split(" ");
      out.push(...state);
      continue;
    }
    const w = pick(options);
    out.push(w);
    state = out.slice(out.length - order);
  }
  out.length = length;

  let total = 0;
  for (const list of next.values()) total += new Set(list).size;
  return { out, states: next.size, avg: total / next.size };
}

// Longest run of consecutive words that appears in the same order in the
// source. Classic longest-common-substring table, one row kept at a time.
function longestRun(out, source) {
  let best = 0;
  let prev = new Array(source.length + 1).fill(0);
  for (let i = 1; i <= out.length; i++) {
    const cur = new Array(source.length + 1).fill(0);
    for (let j = 1; j <= source.length; j++) {
      if (out[i - 1] === source[j - 1]) {
        cur[j] = prev[j - 1] + 1;
        if (cur[j] > best) best = cur[j];
      }
    }
    prev = cur;
  }
  return best;
}

if (typeof module !== "undefined") {
  module.exports = { makeRandom, tokenize, buildChain, generate, longestRun };
}

// ---- page wiring (skipped under node) ----
if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  const source = $("source");
  source.value = SAMPLE;

  function showSourceCount() {
    const n = tokenize(source.value).length;
    $("srccount").textContent = n + " words";
  }

  function run() {
    const words = tokenize(source.value);
    const order = Number($("order").value);
    const length = Number($("length").value);
    const out = $("output");
    $("copystatus").textContent = "";

    if (words.length <= order) {
      out.textContent = "The source needs more than " + order + " words for order " + order + ".";
      for (const id of ["st-states", "st-avg", "st-run"]) $(id).textContent = "-";
      return;
    }

    const seedText = $("seed").value.trim();
    // no seed: use a fresh random one each time
    const rand = makeRandom(seedText || String(Math.random()));
    const r = generate(words, order, length, $("sentstart").checked, rand);
    out.textContent = r.out.join(" ");

    $("st-states").textContent = r.states;
    $("st-avg").textContent = r.avg.toFixed(2);
    const run = longestRun(r.out, words);
    $("st-run").textContent = run + (run === 1 ? " word" : " words") + " (of " + r.out.length + ")";
  }

  $("order").addEventListener("input", () => { $("orderout").textContent = $("order").value; });
  $("length").addEventListener("input", () => { $("lengthout").textContent = $("length").value; });
  source.addEventListener("input", showSourceCount);
  $("generate").addEventListener("click", run);

  $("copy").addEventListener("click", async () => {
    const text = $("output").textContent;
    try {
      await navigator.clipboard.writeText(text);
      $("copystatus").textContent = "Copied.";
    } catch (e) {
      // clipboard can be blocked on file://, fall back to selecting the text
      const range = document.createRange();
      range.selectNodeContents($("output"));
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      $("copystatus").textContent = "Selected. Press Ctrl+C.";
    }
  });

  showSourceCount();
  run();
}
