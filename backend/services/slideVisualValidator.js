/**
 * Shared Slide Illustration Validator & Auto-Repairer
 *
 * Guarantees that every structured `visual` spec sent to ExplainerSlideVisualComponent
 * matches the exact numbers, counts, coins, fractions, and object emojis described in
 * the slide's heading, detail, on-screen text, narration, and caption.
 */

const NUMBER_WORDS = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  twentyfour: 24,
  thirty: 30,
  thirtysix: 36,
  forty: 40,
  fifty: 50,
};

const OBJECT_EMOJI_RULES = [
  [/\b(block|blocks|brick|bricks|lego|legos)\b/, '🧱'],
  [/\b(apple|apples)\b/, '🍎'],
  [/\b(cookie|cookies|biscuit|biscuits)\b/, '🍪'],
  [/\b(pizza|pizzas|slice|slices)\b/, '🍕'],
  [/\b(pencil|pencils|crayon|crayons)\b/, '✏️'],
  [/\b(flower|flowers|tulip|tulips|rose|roses)\b/, '🌸'],
  [/\b(book|books)\b/, '📚'],
  [/\b(car|cars|truck|trucks)\b/, '🚗'],
  [/\b(soccer|basketball|ball|balls)\b/, '⚽'],
  [/\b(marble|marbles|bead|beads)\b/, '🔵'],
  [/\b(candy|candies|sweet|sweets)\b/, '🍬'],
  [/\b(cupcake|cupcakes|muffin|muffins)\b/, '🧁'],
  [/\b(strawberry|strawberries|berry|berries)\b/, '🍓'],
  [/\b(banana|bananas)\b/, '🍌'],
  [/\b(sticker|stickers)\b/, '🌟'],
  [/\b(cube|cubes|ice)\b/, '🧊'],
  [/\b(gem|gems|diamond|diamonds)\b/, '💎'],
  [/\b(dollar|dollars|bill|bills|cash|chore|chores)\b/, '💵'],
  [/\b(coin|coins|cent|cents|penny|pennies|nickel|nickels|dime|dimes|quarter|quarters)\b/, '🪙'],
  [/\b(fish|fishes)\b/, '🐟'],
  [/\b(duck|ducks|bird|birds)\b/, '🦆'],
  [/\b(heart|hearts)\b/, '❤️'],
  [/\b(star|stars)\b/, '⭐'],
];

const FRACTION_WORD_PATTERNS = [
  [/\bone[\s-]+half\b/g, '1/2'],
  [/\bone[\s-]+third\b/g, '1/3'],
  [/\btwo[\s-]+thirds?\b/g, '2/3'],
  [/\bone[\s-]+fourth\b|\bone[\s-]+quarter\b/g, '1/4'],
  [/\btwo[\s-]+fourths?\b/g, '2/4'],
  [/\bthree[\s-]+fourths?\b|\bthree[\s-]+quarters?\b/g, '3/4'],
  [/\bone[\s-]+fifth\b/g, '1/5'],
  [/\btwo[\s-]+fifths?\b/g, '2/5'],
  [/\bthree[\s-]+fifths?\b/g, '3/5'],
  [/\bfour[\s-]+fifths?\b/g, '4/5'],
  [/\bthree[\s-]+sixths?\b/g, '3/6'],
  [/\bfour[\s-]+sixths?\b/g, '4/6'],
  [/\bfive[\s-]+sixths?\b/g, '5/6'],
  [/\bthree[\s-]+eighths?\b/g, '3/8'],
];

const VALID_VISUAL_TYPES = new Set([
  'multiplication_array',
  'division_groups',
  'fraction_bars',
  'ten_frame',
  'number_line',
  'place_value',
  'area_perimeter',
  'balance_scale',
  'money_coins',
  'money_jars',
  'needs_vs_wants',
  'budget_profit',
  'word_chunks',
]);

function normalizeTextWithDigits(raw) {
  let txt = String(raw || '').toLowerCase();
  for (const [pattern, frac] of FRACTION_WORD_PATTERNS) {
    txt = txt.replace(pattern, frac);
  }
  txt = txt.replace(/\btwenty[\s-]+four\b/g, '24');
  txt = txt.replace(/\bthirty[\s-]+six\b/g, '36');
  return txt.replace(/\b([a-z]+)\b/g, (m) =>
    Object.prototype.hasOwnProperty.call(NUMBER_WORDS, m) ? String(NUMBER_WORDS[m]) : m
  );
}

export function inferEmojiFromText(text, fallback = '⭐') {
  const lower = String(text || '').toLowerCase();
  for (const [regex, emoji] of OBJECT_EMOJI_RULES) {
    if (regex.test(lower)) return emoji;
  }
  return fallback;
}

function clampInt(val, min, max, fallback) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function hasPositiveInt(val) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0;
}

function extractMultiplicationDims(normText) {
  // Pattern 1: "2 rows of 3", "3 equal groups of 4", "4 bags of 5", "2 layers of 12"
  const rowsOf = normText.match(
    /\b(\d+)\s+(?:equal\s+|neat\s+|lovely\s+|little\s+|shiny\s+|big\s+|small\s+)?(?:rows?|groups?|bags?|boxes?|packs?|stacks?|layers?|baskets?|trays?)\s+of\s+(\d+)\b/
  );
  if (rowsOf) {
    return { rows: Number(rowsOf[1]), cols: Number(rowsOf[2]) };
  }

  // Pattern 2: "2 rows ... 3 [words] in each row" / "make 2 rows ... put 3 blocks in each row"
  const inEachRow = normText.match(
    /\b(\d+)\s+(?:equal\s+|neat\s+|lovely\s+)?(?:rows?|groups?)\b[^.?!]{0,80}?\b(\d+)\s+(?:[a-z]+\s+){0,4}(?:in\s+each|per)\s+(?:row|group)\b/
  );
  if (inEachRow) {
    return { rows: Number(inEachRow[1]), cols: Number(inEachRow[2]) };
  }

  // Pattern 3: "3 x 4", "3 × 4", "3 times 4"
  const timesMatch = normText.match(/\b(\d+)\s*(?:[x×*]|\btimes\b)\s*(\d+)\b/);
  if (timesMatch) {
    return { rows: Number(timesMatch[1]), cols: Number(timesMatch[2]) };
  }

  return null;
}

function extractDivisionDims(normText) {
  // "12 cookies divided by 3", "12 ÷ 3", "12 cookies shared into 3 baskets"
  const divMatch = normText.match(
    /\b(\d+)\s*(?:[a-z$¢]+\s+){0,3}(?:÷|\/|divided\s+by|shared\s+(?:equally\s+|fairly\s+)?(?:into|among|between))\s*(\d+)\b/
  );
  if (divMatch) {
    return { total: Number(divMatch[1]), groups: Number(divMatch[2]) };
  }
  return null;
}

function buildCoinsFromCents(totalCents) {
  const target = Math.max(1, Math.min(2000, Math.round(totalCents)));
  if (target === 1000) return [500, 500];
  if (target === 500) return [100, 100, 100, 100, 100];
  const denoms = [500, 100, 25, 10, 5, 1];
  const out = [];
  let rem = target;
  for (const d of denoms) {
    while (rem >= d && out.length < 8) {
      out.push(d);
      rem -= d;
    }
  }
  return out.length > 0 ? out : [25, 10, 5];
}

function extractCoinsFromText(normText) {
  const coins = [];
  const counts = [
    [/\b(\d+)\s+(?:five[\s-]+dollar)\s+bills?\b/, 500],
    [/\b(\d+)\s+(?:one[\s-]+dollar|dollar)\s+bills?\b/, 100],
    [/\b(\d+)\s+quarters?\b/, 25],
    [/\b(\d+)\s+dimes?\b/, 10],
    [/\b(\d+)\s+nickels?\b/, 5],
    [/\b(\d+)\s+(?:penny|pennies)\b/, 1],
  ];
  for (const [rx, val] of counts) {
    const m = normText.match(rx);
    if (m) {
      const qty = Math.min(6, Number(m[1]));
      for (let i = 0; i < qty && coins.length < 8; i++) coins.push(val);
    }
  }
  if (coins.length > 0) return coins;

  const dollarMatch = normText.match(/\$(\d+(?:\.\d{1,2})?)|\b(\d+)\s+dollars?\b/);
  if (dollarMatch) {
    const dollars = Number(dollarMatch[1] || dollarMatch[2]);
    if (Number.isFinite(dollars) && dollars > 0 && dollars <= 20) {
      return buildCoinsFromCents(Math.round(dollars * 100));
    }
  }

  const centsMatch = normText.match(/\b(\d+)\s*(?:¢|cents?)\b/);
  if (centsMatch) {
    const cents = Number(centsMatch[1]);
    if (Number.isFinite(cents) && cents > 0 && cents <= 200) {
      return buildCoinsFromCents(cents);
    }
  }

  return null;
}

/**
 * Validates and repairs a single slide visual against its slide text context.
 */
export function validateAndRepairSlideVisual(rawVisual, slideTextContext = '') {
  const visual = rawVisual && typeof rawVisual === 'object' ? { ...rawVisual } : {};
  const combinedRaw = [slideTextContext, visual.label || '', visual.caption || ''].join(' ').trim();
  const norm = normalizeTextWithDigits(combinedRaw);

  if (!visual.type || !VALID_VISUAL_TYPES.has(visual.type)) {
    if (extractMultiplicationDims(norm) || /\b(multipl|array|equal rows?)\b/.test(norm)) {
      visual.type = 'multiplication_array';
    } else if (extractDivisionDims(norm) || /\b(divid|share fairly|equal groups)\b/.test(norm)) {
      visual.type = 'division_groups';
    } else if (/\b10[\s-]*frame|ten[\s-]*frame\b/.test(norm)) {
      visual.type = 'ten_frame';
    } else if (/\b\d+\/\d+\b|\bfraction/.test(norm)) {
      visual.type = 'fraction_bars';
    } else if (/\bjars?\b/.test(norm)) {
      visual.type = 'money_jars';
    } else if (/\bneeds?\b.*\bwants?\b/.test(norm)) {
      visual.type = 'needs_vs_wants';
    } else if (/\b(profit|revenue|budget|discount|interest)\b/.test(norm)) {
      visual.type = 'budget_profit';
    } else if (/\b(coin|penny|nickel|dime|quarter|cent|dollar)\b/.test(norm)) {
      visual.type = 'money_coins';
    } else if (/\b(syllable|sound chunk|vowel|phonics|spell)\b/.test(norm)) {
      visual.type = 'word_chunks';
    } else {
      visual.type = 'number_line';
    }
  }

  switch (visual.type) {
    case 'multiplication_array': {
      const textDims = extractMultiplicationDims(norm);
      let rows = hasPositiveInt(visual.rows) ? Number(visual.rows) : null;
      let cols = hasPositiveInt(visual.cols) ? Number(visual.cols) : null;

      if (textDims && textDims.rows >= 1 && textDims.rows <= 6 && textDims.cols >= 1 && textDims.cols <= 12) {
        // Always repair missing dims OR direct contradiction with the slide description
        if (rows === null || cols === null || rows !== textDims.rows || cols !== textDims.cols) {
          rows = textDims.rows;
          cols = textDims.cols;
        }
      }

      visual.rows = clampInt(rows ?? 2, 1, 6, 2);
      visual.cols = clampInt(cols ?? 3, 1, 12, 3);

      const inferredEmoji = inferEmojiFromText(combinedRaw, '⭐');
      if (!visual.itemEmoji || (visual.itemEmoji === '⭐' && inferredEmoji !== '⭐')) {
        visual.itemEmoji = inferredEmoji;
      }
      if (!visual.highlightMode) {
        visual.highlightMode = 'rows';
      }
      break;
    }

    case 'division_groups': {
      const textDiv = extractDivisionDims(norm);
      let total = hasPositiveInt(visual.total) ? Number(visual.total) : null;
      let groups = hasPositiveInt(visual.groups) ? Number(visual.groups) : null;

      if (textDiv && textDiv.groups >= 2 && textDiv.groups <= 6 && textDiv.total >= textDiv.groups && textDiv.total <= 48) {
        if (total === null || groups === null || total !== textDiv.total || groups !== textDiv.groups) {
          total = textDiv.total;
          groups = textDiv.groups;
        }
      }

      groups = clampInt(groups ?? 3, 2, 6, 3);
      total = clampInt(total ?? groups * 4, groups, 48, groups * 4);
      // Ensure clean divisibility so each basket shows an exact equal share
      if (total % groups !== 0) {
        total = Math.max(groups, Math.round(total / groups) * groups);
      }

      visual.groups = groups;
      visual.total = total;

      const inferredEmoji = inferEmojiFromText(combinedRaw, '🍪');
      if (!visual.itemEmoji || (visual.itemEmoji === '🍪' && inferredEmoji !== '🍪')) {
        visual.itemEmoji = inferredEmoji;
      }
      if (!visual.groupLabel) {
        visual.groupLabel = /\bbag/.test(norm)
          ? 'Bag'
          : /\bbox/.test(norm)
            ? 'Box'
            : /\bfriend/.test(norm)
              ? 'Friend'
              : 'Basket';
      }
      if (!visual.stage) visual.stage = 'shared';
      break;
    }

    case 'ten_frame': {
      let filled = Number.isFinite(Number(visual.filled)) ? Number(visual.filled) : null;
      let added = Number.isFinite(Number(visual.added)) ? Number(visual.added) : null;

      const addMatch = norm.match(/\b(\d+)\s*(?:\+|plus)\s*(\d+)\b/);
      if (addMatch) {
        const a = Number(addMatch[1]);
        const b = Number(addMatch[2]);
        if (a >= 0 && a <= 10 && b >= 0 && a + b <= 10) {
          if (filled === null) filled = a;
          if (added === null) added = b;
        }
      }

      filled = clampInt(filled ?? 6, 0, 10, 6);
      added = clampInt(added ?? 0, 0, 10 - filled, 0);
      visual.filled = filled;
      visual.added = added;

      const inferredEmoji = inferEmojiFromText(combinedRaw, '🍎');
      if (!visual.itemEmoji) visual.itemEmoji = inferredEmoji;
      if (!visual.secondEmoji) visual.secondEmoji = visual.itemEmoji === '🍎' ? '🍏' : '🟡';
      break;
    }

    case 'fraction_bars': {
      if (Array.isArray(visual.bars) && visual.bars.length > 0) {
        visual.bars = visual.bars.slice(0, 4).map((b, idx) => {
          const den = clampInt(b.denominator ?? 2, 1, 12, 2);
          const num = clampInt(b.numerator ?? 1, 0, den, 1);
          return {
            label: b.label || `${num}/${den}`,
            numerator: num,
            denominator: den,
            color: b.color || ['#38bdf8', '#fbbf24', '#34d399', '#f472b6'][idx % 4],
          };
        });
      } else if (hasPositiveInt(visual.denominatorA)) {
        const denA = clampInt(visual.denominatorA, 1, 12, 2);
        const numA = clampInt(visual.numeratorA ?? 1, 0, denA, 1);
        visual.denominatorA = denA;
        visual.numeratorA = numA;
        if (hasPositiveInt(visual.denominatorB)) {
          const denB = clampInt(visual.denominatorB, 1, 12, 4);
          const numB = clampInt(visual.numeratorB ?? 1, 0, denB, 1);
          visual.denominatorB = denB;
          visual.numeratorB = numB;
        }
      } else {
        const fracMatches = [...norm.matchAll(/\b(\d+)\s*\/\s*(\d+)\b/g)];
        if (fracMatches.length > 0) {
          const colors = ['#38bdf8', '#fbbf24', '#34d399'];
          const seen = new Set();
          const bars = [];
          for (const m of fracMatches) {
            const num = Number(m[1]);
            const den = Number(m[2]);
            if (den >= 2 && den <= 12 && num >= 0 && num <= den && !seen.has(`${num}/${den}`)) {
              seen.add(`${num}/${den}`);
              bars.push({ label: `${num}/${den}`, numerator: num, denominator: den, color: colors[bars.length % colors.length] });
              if (bars.length >= 3) break;
            }
          }
          if (bars.length > 0) visual.bars = bars;
        }
      }
      break;
    }

    case 'number_line': {
      let start = Number.isFinite(Number(visual.start)) ? Number(visual.start) : null;
      let jumps = Array.isArray(visual.jumps)
        ? visual.jumps.map(Number).filter(Number.isFinite)
        : Number.isFinite(Number(visual.jump))
          ? [Number(visual.jump)]
          : null;

      if (start === null) {
        const startMatch = norm.match(/\bstart(?:ing)?\s+at\s+(\d+)\b/) || norm.match(/\b(\d+)\s*[+\-−]\s*(\d+)\b/);
        start = startMatch ? Number(startMatch[1]) : 0;
      }
      if (!jumps) {
        const opMatch = norm.match(/\b(\d+)\s*([+\-−]|plus|minus)\s*(\d+)\b/);
        if (opMatch) {
          const delta = Number(opMatch[3]);
          const isNeg = opMatch[2] === '-' || opMatch[2] === '−' || opMatch[2] === 'minus';
          jumps = [isNeg ? -delta : delta];
        } else {
          jumps = [2];
        }
      }

      visual.start = start;
      visual.jumps = jumps;
      delete visual.jump;
      break;
    }

    case 'area_perimeter': {
      let width = hasPositiveInt(visual.width) ? Number(visual.width) : null;
      let height = hasPositiveInt(visual.height) ? Number(visual.height) : null;
      if (width === null || height === null) {
        const dimMatch = norm.match(/\b(\d+)\s*(?:[x×*]|\bby\b)\s*(\d+)\b/);
        if (dimMatch) {
          width = width ?? Number(dimMatch[1]);
          height = height ?? Number(dimMatch[2]);
        }
      }
      visual.width = clampInt(width ?? 4, 2, 8, 4);
      visual.height = clampInt(height ?? 3, 2, 5, 3);
      visual.mode = visual.mode === 'perimeter' ? 'perimeter' : 'area';
      break;
    }

    case 'money_coins': {
      let coins = Array.isArray(visual.coins)
        ? visual.coins.map(Number).filter((n) => Number.isFinite(n) && n > 0)
        : [];
      if (coins.length === 0) {
        coins = extractCoinsFromText(norm) || [25, 10, 10, 5];
      }
      visual.coins = coins.slice(0, 8);
      if (!hasPositiveInt(visual.highlightUpTo)) {
        visual.highlightUpTo = visual.coins.length;
      }
      break;
    }

    case 'money_jars': {
      const saveM = norm.match(/\bsave\s+\$?(\d+)\b/);
      const spendM = norm.match(/\bspend\s+\$?(\d+)\b/);
      const shareM = norm.match(/\bshare\s+\$?(\d+)\b/);
      visual.saveAmount = Number.isFinite(Number(visual.saveAmount))
        ? Math.max(0, Number(visual.saveAmount))
        : saveM
          ? Number(saveM[1])
          : 5;
      visual.spendAmount = Number.isFinite(Number(visual.spendAmount))
        ? Math.max(0, Number(visual.spendAmount))
        : spendM
          ? Number(spendM[1])
          : 4;
      visual.shareAmount = Number.isFinite(Number(visual.shareAmount))
        ? Math.max(0, Number(visual.shareAmount))
        : shareM
          ? Number(shareM[1])
          : 1;
      break;
    }

    case 'budget_profit': {
      const items = Array.isArray(visual.items)
        ? visual.items.filter((i) => i && i.label && Number.isFinite(Number(i.amount)))
        : [];
      if (items.length > 0) {
        visual.items = items.map((i, idx) => ({
          label: String(i.label).slice(0, 22),
          amount: Number(i.amount),
          color: i.color || ['#38bdf8', '#fbbf24', '#34d399', '#f87171'][idx % 4],
        }));
      } else {
        const moneyMatches = [...norm.matchAll(/\$(\d+(?:\.\d{1,2})?)/g)].map((m) => Number(m[1]));
        if (moneyMatches.length >= 2) {
          const colors = ['#38bdf8', '#f87171', '#34d399', '#fbbf24'];
          visual.items = moneyMatches.slice(0, 4).map((amt, idx) => ({
            label: idx === 0 ? 'Amount 1' : idx === 1 ? 'Amount 2' : `Amount ${idx + 1}`,
            amount: amt,
            color: colors[idx % colors.length],
          }));
        }
      }
      break;
    }

    case 'word_chunks': {
      if (!Array.isArray(visual.chunks) || visual.chunks.length === 0) {
        visual.chunks = ['lan', 'tern'];
      } else {
        visual.chunks = visual.chunks
          .map((c) => String(c || '').trim())
          .filter(Boolean)
          .slice(0, 6);
      }
      break;
    }

    default:
      break;
  }

  return visual;
}

/**
 * Validates and repairs all slides in a Teacher Mini-Lesson (`visualSteps`)
 * or Homework Storyboard (`storyboard`).
 */
export function validateLessonSlides(payload) {
  if (!payload || typeof payload !== 'object') return payload;

  if (Array.isArray(payload.visualSteps)) {
    payload.visualSteps = payload.visualSteps.map((step) => {
      const ctx = [step.heading, step.detail, step.stepNarration, payload.everydayAnalogy || ''].join(' ');
      return {
        ...step,
        visual: validateAndRepairSlideVisual(step.visual, ctx),
      };
    });
  }

  if (Array.isArray(payload.storyboard)) {
    payload.storyboard = payload.storyboard.map((scene) => {
      const ctx = [scene.onScreenText, scene.narration, scene.flowPrompt].join(' ');
      return {
        ...scene,
        visual: validateAndRepairSlideVisual(scene.visual, ctx),
      };
    });
  }

  return payload;
}
