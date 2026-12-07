import { CommonModule } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import {
  SlideVisualBudgetItem,
  SlideVisualFractionBar,
  SlideVisualSpec,
} from '../../core/models/tutor.models';

@Component({
  selector: 'app-explainer-slide-visual',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './explainer-slide-visual.component.html',
  styleUrl: './explainer-slide-visual.component.css',
})
export class ExplainerSlideVisualComponent {
  readonly visual = input<SlideVisualSpec | null | undefined>(null);
  readonly fallbackText = input<string>('');
  readonly conceptHint = input<string>('');
  readonly stepIndex = input<number>(0);

  /**
   * Resolves explicit visual spec or smartly infers a visual diagram from text/concept
   * so older cached concepts or custom homework slides always show a real illustration.
   */
  readonly resolved = computed<SlideVisualSpec>(() => {
    const explicit = this.visual();
    const hint = `${this.conceptHint()} ${this.fallbackText()}`.toLowerCase();
    if (explicit && explicit.type) {
      return this.sanitizeExplicitVisual(explicit, `${hint} ${(explicit.label || '').toLowerCase()}`);
    }

    const step = this.stepIndex();

    // Detect multiplication like "3 x 4" or "4 × 5"
    const multMatch = hint.match(/(\d+)\s*[x×*]\s*(\d+)/);
    if (multMatch || hint.includes('multipl') || hint.includes('array')) {
      const rows = Math.max(2, Math.min(6, Number(multMatch?.[1] || 3)));
      const cols = Math.max(2, Math.min(7, Number(multMatch?.[2] || 4)));
      return {
        type: 'multiplication_array',
        rows,
        cols,
        highlightMode: step === 0 ? 'rows' : step === 1 ? 'skip_count' : 'total',
        itemEmoji: '⭐',
        label: `${rows} equal rows × ${cols} = ${rows * cols}`,
      };
    }

    // Detect division like "12 ÷ 3"
    const divMatch = hint.match(/(\d+)\s*[÷/]\s*(\d+)/);
    if (hint.includes('divid') || hint.includes('÷') || hint.includes('share') || hint.includes('ratio')) {
      const total = Math.max(6, Math.min(24, Number(divMatch?.[1] || 12)));
      const groups = Math.max(2, Math.min(6, Number(divMatch?.[2] || 3)));
      return {
        type: 'division_groups',
        total,
        groups,
        stage: step === 0 ? 'pile' : step === 1 ? 'shared' : 'check',
        itemEmoji: '🍪',
        groupLabel: 'Basket',
        label: `${total} shared equally into ${groups} baskets`,
      };
    }

    // Detect fractions like "1/2"
    const fracMatch = hint.match(/(\d+)\s*\/\s*(\d+)/);
    if (hint.includes('fraction') || fracMatch) {
      const num = Math.max(1, Math.min(7, Number(fracMatch?.[1] || 1)));
      const den = Math.max(2, Math.min(8, Number(fracMatch?.[2] || 2)));
      return {
        type: 'fraction_bars',
        bars: [
          { label: `${num}/${den}`, numerator: num, denominator: den, color: '#38bdf8' },
          { label: `${num * 2}/${den * 2}`, numerator: num * 2, denominator: den * 2, color: '#fbbf24' },
        ],
        showAlignLine: true,
        caption: 'Line up equal-length bars to compare fractions!',
      };
    }

    if (hint.includes('jar') || hint.includes('save') || hint.includes('budget')) {
      return {
        type: 'money_jars',
        saveAmount: 5,
        spendAmount: 4,
        shareAmount: 1,
        label: 'Save $5 · Spend $4 · Share $1',
      };
    }

    if (hint.includes('coin') || hint.includes('¢') || hint.includes('$') || hint.includes('money')) {
      return {
        type: 'money_coins',
        coins: [25, 10, 10, 5],
        highlightUpTo: 4,
        label: 'Count from biggest coin down to smallest!',
      };
    }

    if (hint.includes('area') || hint.includes('perimeter')) {
      return {
        type: 'area_perimeter',
        width: 5,
        height: 3,
        mode: hint.includes('perimeter') ? 'perimeter' : 'area',
        unit: 'm',
        label: 'Area = Inside tiles · Perimeter = Outside fence',
      };
    }

    if (hint.includes('equation') || hint.includes('algebra') || hint.includes('x +')) {
      return {
        type: 'balance_scale',
        leftExpr: 'x + 7',
        rightExpr: '15',
        action: 'Keep both sides balanced!',
        label: 'Whatever you do to one side, do to the other!',
      };
    }

    if (hint.includes('ten-frame') || hint.includes('make 10') || hint.includes('make-a-ten')) {
      return {
        type: 'ten_frame',
        filled: 7,
        added: 3,
        itemEmoji: '🍎',
        secondEmoji: '🍏',
        label: '7 + 3 = 10 full frame!',
      };
    }

    // Default friendly number line illustration
    return {
      type: 'number_line',
      start: 4,
      jumps: [3],
      min: 0,
      max: 10,
      label: this.fallbackText() || 'Take one calm step at a time!',
    };
  });

  private sanitizeExplicitVisual(explicit: SlideVisualSpec, rawHint: string): SlideVisualSpec {
    if (explicit.type !== 'multiplication_array') {
      return explicit;
    }
    const wordMap: Record<string, string> = {
      one: '1', two: '2', three: '3', four: '4', five: '5', six: '6',
      seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12',
    };
    const norm = rawHint.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g, (m) => wordMap[m] || m);
    const out: SlideVisualSpec = { ...explicit };

    const rowsOf =
      norm.match(/\b(\d+)\s+(?:equal\s+|neat\s+|lovely\s+)?(?:rows?|groups?|bags?|boxes?|layers?)\s+of\s+(\d+)\b/) ||
      norm.match(/\b(\d+)\s*[x×*]\s*(\d+)\b/);

    if (rowsOf) {
      const r = Number(rowsOf[1]);
      const c = Number(rowsOf[2]);
      if (r >= 1 && r <= 6 && c >= 1 && c <= 12) {
        if (!out.rows || !out.cols) {
          out.rows = out.rows || r;
          out.cols = out.cols || c;
        }
      }
    }

    if (!out.itemEmoji) {
      if (/\b(block|brick|lego)s?\b/.test(norm)) out.itemEmoji = '🧱';
      else if (/\bapples?\b/.test(norm)) out.itemEmoji = '🍎';
      else if (/\bcookies?\b/.test(norm)) out.itemEmoji = '🍪';
      else if (/\b(dollar|bill|chore)s?\b/.test(norm)) out.itemEmoji = '💵';
      else if (/\bcubes?\b/.test(norm)) out.itemEmoji = '🧊';
    }
    return out;
  }

  // ---- Multiplication Array Helpers ----
  readonly arrayRows = computed<number[]>(() => {
    const r = Math.max(1, Math.min(6, Number(this.resolved().rows || 2)));
    return Array.from({ length: r }, (_, i) => i);
  });

  readonly arrayCols = computed<number[]>(() => {
    const c = Math.max(1, Math.min(12, Number(this.resolved().cols || 3)));
    return Array.from({ length: c }, (_, i) => i);
  });

  readonly isDenseArray = computed(() => this.arrayCols().length > 8);

  readonly arrayTotal = computed(() => this.arrayRows().length * this.arrayCols().length);

  // ---- Division Groups Helpers ----
  readonly divisionGroups = computed<number[]>(() => {
    const g = Math.max(2, Math.min(6, Number(this.resolved().groups || 3)));
    return Array.from({ length: g }, (_, i) => i);
  });

  readonly divisionPerGroup = computed<number>(() => {
    const total = Math.max(2, Math.min(48, Number(this.resolved().total || 12)));
    const g = this.divisionGroups().length;
    return Math.max(1, Math.floor(total / g));
  });

  readonly divisionPerGroupItems = computed<number[]>(() =>
    Array.from({ length: Math.min(12, this.divisionPerGroup()) }, (_, i) => i)
  );

  readonly divisionPileItems = computed<number[]>(() => {
    const total = Math.max(2, Math.min(36, Number(this.resolved().total || 12)));
    return Array.from({ length: total }, (_, i) => i);
  });

  // ---- Fraction Bars Helpers ----
  readonly fractionBars = computed<SlideVisualFractionBar[]>(() => {
    const v = this.resolved();
    if (Array.isArray(v.bars) && v.bars.length > 0) {
      return v.bars.map((b) => ({
        label: b.label,
        numerator: Math.max(0, Math.min(12, Number(b.numerator || 0))),
        denominator: Math.max(1, Math.min(12, Number(b.denominator || 2))),
        color: b.color || '#38bdf8',
      }));
    }
    const denA = Math.max(1, Math.min(12, Number(v.denominatorA || 2)));
    const numA = Math.max(0, Math.min(denA, Number(v.numeratorA ?? 1)));
    const list: SlideVisualFractionBar[] = [
      { label: `${numA}/${denA}`, numerator: numA, denominator: denA, color: '#38bdf8' },
    ];
    if (v.denominatorB) {
      const denB = Math.max(1, Math.min(12, Number(v.denominatorB)));
      const numB = Math.max(0, Math.min(denB, Number(v.numeratorB ?? 2)));
      list.push({ label: `${numB}/${denB}`, numerator: numB, denominator: denB, color: '#fbbf24' });
    }
    return list;
  });

  segmentsFor(den: number): number[] {
    return Array.from({ length: Math.max(1, Math.min(12, den)) }, (_, i) => i);
  }

  // ---- Ten-Frame Helpers ----
  readonly tenFrameCells = computed<Array<'first' | 'second' | 'empty'>>(() => {
    const v = this.resolved();
    const filled = Math.max(0, Math.min(10, Number(v.filled ?? 6)));
    const added = Math.max(0, Math.min(10 - filled, Number(v.added ?? 0)));
    return Array.from({ length: 10 }, (_, idx) => {
      if (idx < filled) return 'first';
      if (idx < filled + added) return 'second';
      return 'empty';
    });
  });

  // ---- Number Line SVG Helpers ----
  readonly numberLineData = computed(() => {
    const v = this.resolved();
    const start = Number(v.start ?? 4);
    const jumps: number[] = Array.isArray(v.jumps)
      ? v.jumps.map(Number).filter(Number.isFinite)
      : v.jump !== undefined
        ? [Number(v.jump)]
        : [3];

    const points = [start];
    let cur = start;
    for (const j of jumps) {
      cur += j;
      points.push(cur);
    }

    const rawMin = v.min !== undefined ? Number(v.min) : Math.min(...points) - 1;
    const rawMax = v.max !== undefined ? Number(v.max) : Math.max(...points) + 1;
    const min = Math.min(rawMin, ...points);
    const max = Math.max(rawMax, ...points, min + 4);
    const span = max - min || 1;

    const padX = 28;
    const width = 400;
    const usable = width - padX * 2;
    const xOf = (val: number) => padX + ((val - min) / span) * usable;

    const tickStep = span > 20 ? 5 : span > 12 ? 2 : 1;
    const ticks: Array<{ val: number; x: number }> = [];
    for (let t = min; t <= max; t += tickStep) {
      ticks.push({ val: t, x: xOf(t) });
    }
    if (ticks[ticks.length - 1]?.val !== max) {
      ticks.push({ val: max, x: xOf(max) });
    }

    const arcs = jumps.map((delta, idx) => {
      const from = points[idx];
      const to = points[idx + 1];
      const x1 = xOf(from);
      const x2 = xOf(to);
      const midX = (x1 + x2) / 2;
      const archH = Math.min(46, Math.max(24, Math.abs(x2 - x1) * 0.36));
      return {
        path: `M ${x1} 68 Q ${midX} ${68 - archH} ${x2} 68`,
        midX,
        labelY: 68 - archH * 0.62,
        text: delta >= 0 ? `+${delta}` : `${delta}`,
        isBack: delta < 0,
      };
    });

    return {
      ticks,
      arcs,
      startX: xOf(start),
      endX: xOf(cur),
      startVal: start,
      endVal: cur,
    };
  });

  // ---- Place Value Helpers ----
  readonly placeValueData = computed(() => {
    const v = this.resolved();
    const tensA = Math.max(0, Math.min(9, Number(v.tensA ?? 2)));
    const onesA = Math.max(0, Math.min(15, Number(v.onesA ?? 7)));
    const tensB = Math.max(0, Math.min(9, Number(v.tensB ?? 1)));
    const onesB = Math.max(0, Math.min(9, Number(v.onesB ?? 6)));
    return {
      tensA: Array.from({ length: tensA }, (_, i) => i),
      onesA: Array.from({ length: onesA }, (_, i) => i),
      tensB: Array.from({ length: tensB }, (_, i) => i),
      onesB: Array.from({ length: onesB }, (_, i) => i),
      operator: v.operator || '+',
      regroup: Boolean(v.regroup),
      showSecondGroup: tensB > 0 || onesB > 0,
    };
  });

  // ---- Area / Perimeter Helpers ----
  readonly areaGrid = computed(() => {
    const v = this.resolved();
    const w = Math.max(2, Math.min(8, Number(v.width || 5)));
    const h = Math.max(2, Math.min(5, Number(v.height || 3)));
    return {
      width: w,
      height: h,
      cells: Array.from({ length: w * h }, (_, i) => i),
      mode: v.mode === 'perimeter' ? 'perimeter' : 'area',
      unit: v.unit || 'm',
      hideDimensions: Boolean(v.hideDimensions),
    };
  });

  // ---- Money Coins Helpers ----
  readonly coinList = computed(() => {
    const v = this.resolved();
    const raw = Array.isArray(v.coins) && v.coins.length > 0 ? v.coins : [25, 10, 10, 5];
    const highlightUpTo = Number(v.highlightUpTo ?? raw.length);
    let running = 0;
    return raw.slice(0, 8).map((val, idx) => {
      running += Number(val);
      return {
        value: Number(val),
        label: val >= 100 ? `$${(val / 100).toFixed(0)}` : `${val}¢`,
        kind: val >= 100 ? 'bill' : val === 25 ? 'quarter' : val === 10 ? 'dime' : val === 5 ? 'nickel' : 'penny',
        runningLabel: running >= 100 ? `$${(running / 100).toFixed(2)}` : `${running}¢`,
        active: idx < highlightUpTo,
      };
    });
  });

  // ---- Money Jars Helpers ----
  readonly jarsData = computed(() => {
    const v = this.resolved();
    const save = Math.max(0, Number(v.saveAmount ?? 5));
    const spend = Math.max(0, Number(v.spendAmount ?? 4));
    const share = Math.max(0, Number(v.shareAmount ?? 1));
    const total = Math.max(1, save + spend + share);
    return [
      { name: 'Save', emoji: '🏦', amount: save, pct: Math.max(14, Math.round((save / total) * 100)), cls: 'jar-save' },
      { name: 'Spend', emoji: '🛍️', amount: spend, pct: Math.max(14, Math.round((spend / total) * 100)), cls: 'jar-spend' },
      { name: 'Share', emoji: '❤️', amount: share, pct: Math.max(14, Math.round((share / total) * 100)), cls: 'jar-share' },
    ];
  });

  // ---- Budget / Profit Bar Helpers ----
  readonly budgetBars = computed<Array<SlideVisualBudgetItem & { widthPct: number }>>(() => {
    const v = this.resolved();
    const items: SlideVisualBudgetItem[] =
      Array.isArray(v.items) && v.items.length > 0
        ? v.items
        : [
            { label: 'Earned', amount: 30, color: '#38bdf8' },
            { label: 'Costs', amount: 10, color: '#f87171' },
            { label: 'Profit', amount: 20, color: '#34d399' },
          ];
    const maxVal = Math.max(1, ...items.map((i) => Number(i.amount || 0)));
    return items.map((i) => ({
      ...i,
      widthPct: Math.max(14, Math.round((Number(i.amount || 0) / maxVal) * 100)),
    }));
  });

  // ---- Word Chunks Helpers ----
  readonly wordChunks = computed<string[]>(() => {
    const v = this.resolved();
    return Array.isArray(v.chunks) && v.chunks.length > 0 ? v.chunks : ['lan', 'tern'];
  });

  formatAmount(val: number): string {
    return Number.isInteger(val) ? `$${val}` : `$${val.toFixed(2)}`;
  }
}
