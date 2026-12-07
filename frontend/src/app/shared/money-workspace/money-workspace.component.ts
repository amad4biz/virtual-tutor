import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  ViewChild,
  computed,
  effect,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

type MoneyToolTab = 'coins' | 'calculator' | 'scratchpad';
type CalcOperator = '+' | '-' | '*' | '/';

interface MoneyDenomination {
  cents: number;
  label: string;
  name: string;
  kind: 'penny' | 'nickel' | 'dime' | 'quarter' | 'bill';
}

interface PlacedMoneyItem {
  id: number;
  cents: number;
  label: string;
  kind: 'penny' | 'nickel' | 'dime' | 'quarter' | 'bill';
}

interface CalcStep {
  expression: string;
  result: string;
  numericValue: number;
}

interface Stroke {
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
}

@Component({
  selector: 'app-money-workspace',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './money-workspace.component.html',
  styleUrl: './money-workspace.component.css',
})
export class MoneyWorkspaceComponent implements AfterViewInit {
  readonly gradeLevel = input<number>(3);
  readonly lessonHint = input<string>('');

  @ViewChild('moneyCanvas') canvasRef?: ElementRef<HTMLCanvasElement>;

  readonly activeTab = signal<MoneyToolTab>('coins');
  readonly showToolSwitcher = signal<boolean>(false);

  readonly activeToolMeta = computed(() => {
    switch (this.activeTab()) {
      case 'coins':
        return {
          title: '🪙 Interactive Coin & Bill Counter',
          guide: 'Tap coins or bills to add them to your mat and watch the total add up automatically!',
        };
      case 'calculator':
        return {
          title: '🧮 Kid Step-by-Step Money Calculator',
          guide: 'Work out totals, change, profit, or discounts one calm step at a time!',
        };
      default:
        return {
          title: '✏️ Money Scratchpad',
          guide: 'Write numbers vertically, sketch coin piles, or jot down your steps!',
        };
    }
  });

  // =========================================================================
  // 1. INTERACTIVE COIN & BILL COUNTER (Exact integer cents -> zero float bugs)
  // =========================================================================
  readonly denominations: MoneyDenomination[] = [
    { cents: 1, label: '1¢', name: 'Penny', kind: 'penny' },
    { cents: 5, label: '5¢', name: 'Nickel', kind: 'nickel' },
    { cents: 10, label: '10¢', name: 'Dime', kind: 'dime' },
    { cents: 25, label: '25¢', name: 'Quarter', kind: 'quarter' },
    { cents: 100, label: '$1', name: '$1 Bill', kind: 'bill' },
    { cents: 500, label: '$5', name: '$5 Bill', kind: 'bill' },
    { cents: 1000, label: '$10', name: '$10 Bill', kind: 'bill' },
  ];

  readonly targetPresets = [
    { label: '30¢', cents: 30 },
    { label: '50¢', cents: 50 },
    { label: '75¢', cents: 75 },
    { label: '$1.00', cents: 100 },
    { label: '$10', cents: 1000 },
    { label: '$20', cents: 2000 },
  ];

  private nextCoinId = 1;
  readonly placedMoney = signal<PlacedMoneyItem[]>([]);
  readonly targetCents = signal<number | null>(null);
  readonly customTargetInput = signal<string>('');

  readonly totalCents = computed(() =>
    this.placedMoney().reduce((sum, item) => sum + item.cents, 0)
  );

  readonly coinEquationText = computed(() => {
    const items = this.placedMoney();
    if (items.length === 0) return 'Tap coins or bills above to start counting!';
    const parts = items.slice(0, 10).map((i) => i.label);
    const suffix = items.length > 10 ? ` + (${items.length - 10} more)` : '';
    return `${parts.join(' + ')}${suffix} = ${this.formatCents(this.totalCents())}`;
  });

  readonly targetComparison = computed(() => {
    const target = this.targetCents();
    if (target === null || target <= 0) return null;
    const diff = target - this.totalCents();
    if (diff === 0) {
      return {
        status: 'exact' as const,
        message: `🎉 Exact match! You reached ${this.formatCents(target)}!`,
      };
    }
    if (diff > 0) {
      return {
        status: 'short' as const,
        message: `You have ${this.formatCents(this.totalCents())} — still need ${this.formatCents(diff)} more to reach ${this.formatCents(target)}!`,
      };
    }
    return {
      status: 'over' as const,
      message: `You have ${this.formatCents(this.totalCents())} — that is ${this.formatCents(-diff)} extra (change back) past ${this.formatCents(target)}!`,
    };
  });

  // =========================================================================
  // 2. KID STEP-BY-STEP MONEY CALCULATOR (Safe state machine + 3-step tape)
  // =========================================================================
  readonly calcDisplay = signal<string>('0');
  readonly calcFirstOperand = signal<number | null>(null);
  readonly calcOperator = signal<CalcOperator | null>(null);
  readonly calcWaitingForSecond = signal<boolean>(false);
  readonly calcError = signal<string | null>(null);
  readonly calcHistory = signal<CalcStep[]>([]);

  readonly calcExpressionLine = computed(() => {
    const first = this.calcFirstOperand();
    const op = this.calcOperator();
    if (first === null || !op) return '';
    return `${this.formatNumber(first)} ${this.symbolFor(op)}`;
  });

  // =========================================================================
  // 3. MONEY SCRATCHPAD CANVAS
  // =========================================================================
  readonly markerColors = [
    { name: 'Green', hex: '#059669' },
    { name: 'Blue', hex: '#1D4ED8' },
    { name: 'Gold', hex: '#D97706' },
    { name: 'Coral', hex: '#BE123C' },
  ];
  readonly selectedColor = signal<string>('#059669');
  readonly eraserMode = signal<boolean>(false);
  readonly strokeCount = signal<number>(0);

  private strokes: Stroke[] = [];
  private activeStroke: Stroke | null = null;
  private isDrawing = false;

  constructor() {
    effect(() => {
      const hint = this.lessonHint().toLowerCase();
      const grade = this.gradeLevel();

      if (
        hint.includes('coin') ||
        hint.includes('penn') ||
        hint.includes('nickel') ||
        hint.includes('dime') ||
        hint.includes('quarter') ||
        hint.includes('¢') ||
        grade <= 2
      ) {
        this.activeTab.set('coins');
      } else {
        this.activeTab.set('calculator');
      }
      this.showToolSwitcher.set(false);
    });
  }

  ngAfterViewInit(): void {
    if (this.activeTab() === 'scratchpad') {
      setTimeout(() => this.redrawCanvas(), 0);
    }
  }

  selectTab(tab: MoneyToolTab): void {
    this.activeTab.set(tab);
    this.showToolSwitcher.set(false);
    if (tab === 'scratchpad') {
      setTimeout(() => this.redrawCanvas(), 0);
    }
  }

  // --- Coin Counter Handlers ---
  addMoney(denom: MoneyDenomination): void {
    if (this.placedMoney().length >= 30) return;
    this.placedMoney.update((list) => [
      ...list,
      { id: this.nextCoinId++, cents: denom.cents, label: denom.label, kind: denom.kind },
    ]);
  }

  removeMoneyItem(id: number): void {
    this.placedMoney.update((list) => list.filter((i) => i.id !== id));
  }

  undoLastMoney(): void {
    this.placedMoney.update((list) => list.slice(0, -1));
  }

  clearMoneyMat(): void {
    this.placedMoney.set([]);
  }

  setTargetPreset(cents: number): void {
    this.targetCents.set(this.targetCents() === cents ? null : cents);
    this.customTargetInput.set('');
  }

  applyCustomTarget(): void {
    const raw = this.customTargetInput().trim().replace(/\$/g, '');
    if (!raw) {
      this.targetCents.set(null);
      return;
    }
    if (raw.endsWith('¢')) {
      const parsedCents = Math.round(Number(raw.slice(0, -1)));
      if (!Number.isNaN(parsedCents) && parsedCents > 0) {
        this.targetCents.set(parsedCents);
      }
      return;
    }
    const num = Number(raw);
    if (Number.isNaN(num) || num <= 0) return;
    // If input has a decimal or user typed a dollar value >= 1 with $, treat as dollars;
    // otherwise treat values like 30 or 75 as cents when <= 99 if they contain no decimal?
    // Keep it predictable: if input contains '.', always dollars; else if <= 50 and totalCents < 100, still let $ or ¢ clarify -> treat plain numbers with '.' as dollars, plain integers with '$' as dollars, and plain numbers as dollars unless user writes '¢'
    const hasDollarSign = this.customTargetInput().includes('$');
    const hasDot = raw.includes('.');
    if (hasDollarSign || hasDot) {
      this.targetCents.set(Math.round(num * 100));
    } else if (num <= 99 && this.gradeLevel() <= 2) {
      this.targetCents.set(Math.round(num));
    } else {
      this.targetCents.set(Math.round(num * 100));
    }
  }

  clearTarget(): void {
    this.targetCents.set(null);
    this.customTargetInput.set('');
  }

  formatCents(cents: number): string {
    const abs = Math.abs(Math.round(cents));
    if (abs < 100) {
      return `${abs}¢`;
    }
    const dollars = (abs / 100).toFixed(2);
    return `$${dollars}`;
  }

  // --- Kid Step-by-Step Calculator Handlers ---
  pressDigit(digit: string): void {
    this.calcError.set(null);
    if (this.calcWaitingForSecond()) {
      this.calcDisplay.set(digit);
      this.calcWaitingForSecond.set(false);
      return;
    }
    const cur = this.calcDisplay();
    if (cur.length >= 10) return;
    this.calcDisplay.set(cur === '0' ? digit : cur + digit);
  }

  pressDecimal(): void {
    this.calcError.set(null);
    if (this.calcWaitingForSecond()) {
      this.calcDisplay.set('0.');
      this.calcWaitingForSecond.set(false);
      return;
    }
    if (!this.calcDisplay().includes('.')) {
      this.calcDisplay.update((v) => v + '.');
    }
  }

  pressOperator(nextOp: CalcOperator): void {
    this.calcError.set(null);
    const inputValue = Number(this.calcDisplay());
    if (Number.isNaN(inputValue)) return;

    const first = this.calcFirstOperand();
    const curOp = this.calcOperator();

    if (first !== null && curOp && !this.calcWaitingForSecond()) {
      const computedVal = this.evaluate(first, inputValue, curOp);
      if (computedVal === null) return;
      this.pushHistory(
        `${this.formatNumber(first)} ${this.symbolFor(curOp)} ${this.formatNumber(inputValue)}`,
        computedVal
      );
      this.calcDisplay.set(this.formatNumber(computedVal));
      this.calcFirstOperand.set(computedVal);
    } else {
      this.calcFirstOperand.set(inputValue);
    }

    this.calcOperator.set(nextOp);
    this.calcWaitingForSecond.set(true);
  }

  pressEquals(): void {
    this.calcError.set(null);
    const first = this.calcFirstOperand();
    const op = this.calcOperator();
    if (first === null || !op) return;

    const second = Number(this.calcDisplay());
    if (Number.isNaN(second)) return;

    const computedVal = this.evaluate(first, second, op);
    if (computedVal === null) return;

    this.pushHistory(
      `${this.formatNumber(first)} ${this.symbolFor(op)} ${this.formatNumber(second)}`,
      computedVal
    );
    this.calcDisplay.set(this.formatNumber(computedVal));
    this.calcFirstOperand.set(null);
    this.calcOperator.set(null);
    this.calcWaitingForSecond.set(true);
  }

  applyBenchmarkPercent(pct: number): void {
    this.calcError.set(null);
    const val = Number(this.calcDisplay());
    if (Number.isNaN(val) || val === 0) return;

    const res = this.cleanNumber((val * pct) / 100);
    this.pushHistory(`${pct}% of ${this.formatNumber(val)}`, res);
    this.calcDisplay.set(this.formatNumber(res));
    this.calcWaitingForSecond.set(true);
  }

  useHistoryValue(value: number): void {
    this.calcError.set(null);
    this.calcDisplay.set(this.formatNumber(value));
    this.calcWaitingForSecond.set(false);
  }

  calcBackspace(): void {
    this.calcError.set(null);
    if (this.calcWaitingForSecond()) return;
    const cur = this.calcDisplay();
    this.calcDisplay.set(cur.length > 1 ? cur.slice(0, -1) : '0');
  }

  calcClear(): void {
    this.calcDisplay.set('0');
    this.calcFirstOperand.set(null);
    this.calcOperator.set(null);
    this.calcWaitingForSecond.set(false);
    this.calcError.set(null);
  }

  clearCalcHistory(): void {
    this.calcHistory.set([]);
  }

  private evaluate(a: number, b: number, op: CalcOperator): number | null {
    if (op === '/' && b === 0) {
      this.calcError.set('Cannot divide by 0! Try another number.');
      this.calcFirstOperand.set(null);
      this.calcOperator.set(null);
      this.calcWaitingForSecond.set(true);
      return null;
    }
    const raw =
      op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : a / b;
    return this.cleanNumber(raw);
  }

  private cleanNumber(n: number): number {
    return Math.round(n * 10000) / 10000;
  }

  private formatNumber(n: number): string {
    const cleaned = this.cleanNumber(n);
    return Number.isInteger(cleaned) ? String(cleaned) : String(cleaned);
  }

  private symbolFor(op: CalcOperator): string {
    if (op === '*') return '×';
    if (op === '/') return '÷';
    if (op === '-') return '−';
    return '+';
  }

  private pushHistory(expression: string, numericValue: number): void {
    const entry: CalcStep = {
      expression,
      result: this.formatNumber(numericValue),
      numericValue,
    };
    this.calcHistory.update((list) => [entry, ...list].slice(0, 3));
  }

  // --- Scratchpad Canvas Handlers ---
  pickColor(hex: string): void {
    this.selectedColor.set(hex);
    this.eraserMode.set(false);
  }

  toggleEraser(): void {
    this.eraserMode.update((v) => !v);
  }

  onPointerDown(event: PointerEvent): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    canvas.setPointerCapture(event.pointerId);
    const pt = this.getCanvasPoint(event, canvas);
    this.isDrawing = true;
    this.activeStroke = {
      color: this.eraserMode() ? '#FFFFFF' : this.selectedColor(),
      width: this.eraserMode() ? 22 : 4,
      points: [pt],
    };
    this.strokes.push(this.activeStroke);
    this.strokeCount.set(this.strokes.length);
    this.redrawCanvas();
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.isDrawing || !this.activeStroke) return;
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    this.activeStroke.points.push(this.getCanvasPoint(event, canvas));
    this.redrawCanvas();
  }

  onPointerUp(): void {
    this.isDrawing = false;
    this.activeStroke = null;
  }

  undoStroke(): void {
    this.strokes.pop();
    this.strokeCount.set(this.strokes.length);
    this.redrawCanvas();
  }

  clearCanvas(): void {
    this.strokes = [];
    this.strokeCount.set(0);
    this.redrawCanvas();
  }

  private getCanvasPoint(event: PointerEvent, canvas: HTMLCanvasElement): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  private redrawCanvas(): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#E2E8F0';
    for (let x = 24; x < canvas.width; x += 28) {
      for (let y = 24; y < canvas.height; y += 28) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const stroke of this.strokes) {
      if (stroke.points.length === 0) continue;
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      if (stroke.points.length === 1) {
        ctx.lineTo(stroke.points[0].x + 0.1, stroke.points[0].y + 0.1);
      }
      ctx.stroke();
    }
  }
}
