import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  ViewChild,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { CelebrationService } from '../../core/services/celebration.service';

type ToolTab = 'scratchpad' | 'tenframes' | 'array' | 'fractions';
type CounterState = 'empty' | 'red' | 'blue';

interface Stroke {
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
}

@Component({
  selector: 'app-math-workspace',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './math-workspace.component.html',
  styleUrl: './math-workspace.component.css',
})
export class MathWorkspaceComponent implements AfterViewInit {
  private readonly celebrationService = inject(CelebrationService);
  readonly gradeLevel = input<number>(3);
  readonly conceptHint = input<string>('');

  @ViewChild('scratchCanvas') canvasRef?: ElementRef<HTMLCanvasElement>;

  readonly activeTab = signal<ToolTab>('scratchpad');
  readonly showToolSwitcher = signal<boolean>(false);

  readonly activeToolMeta = computed(() => {
    switch (this.activeTab()) {
      case 'fractions':
        return {
          title: '🍕 Fraction Bars Helper',
          guide: 'Tap pieces on both bars to compare sizes and see which fractions match!',
        };
      case 'array':
        return {
          title: '⭐ Array Grid Helper',
          guide: 'Tap + or − to build equal rows of stars and read the skip-count numbers on the right!',
        };
      case 'tenframes':
        return {
          title: '🔴 Ten-Frames Counter',
          guide: 'Tap any empty box to drop a counter and watch the total add up below!',
        };
      default:
        return {
          title: '✏️ Draw & Work It Out',
          guide: 'Sketch dots, tally marks, or write numbers with your finger or mouse!',
        };
    }
  });

  // Scratchpad Canvas state
  readonly markerColors = [
    { name: 'Blue', hex: '#1D4ED8' },
    { name: 'Green', hex: '#15803D' },
    { name: 'Gold', hex: '#D97706' },
    { name: 'Coral', hex: '#BE123C' },
  ];
  readonly selectedColor = signal<string>('#1D4ED8');
  readonly eraserMode = signal<boolean>(false);
  readonly strokeCount = signal<number>(0);

  private strokes: Stroke[] = [];
  private activeStroke: Stroke | null = null;
  private isDrawing = false;

  // Ten-Frames state (2 frames x 10 cells = 20 cells)
  readonly activeCounterColor = signal<'red' | 'blue'>('red');
  readonly tenFrameCells = signal<CounterState[]>(Array(20).fill('empty'));

  readonly redCount = computed(
    () => this.tenFrameCells().filter((c) => c === 'red').length
  );
  readonly blueCount = computed(
    () => this.tenFrameCells().filter((c) => c === 'blue').length
  );
  readonly totalCounters = computed(() => this.redCount() + this.blueCount());

  // Multiplication Array Builder state
  readonly arrayRows = signal<number>(3);
  readonly arrayCols = signal<number>(4);
  readonly rowIndices = computed(() =>
    Array.from({ length: this.arrayRows() }, (_, i) => i)
  );
  readonly colIndices = computed(() =>
    Array.from({ length: this.arrayCols() }, (_, i) => i)
  );
  readonly arrayTotal = computed(() => this.arrayRows() * this.arrayCols());

  // Interactive Fraction Bars state
  readonly denomA = signal<number>(2);
  readonly shadedA = signal<number>(1);
  readonly denomB = signal<number>(4);
  readonly shadedB = signal<number>(2);

  readonly segmentsA = computed(() =>
    Array.from({ length: this.denomA() }, (_, i) => i)
  );
  readonly segmentsB = computed(() =>
    Array.from({ length: this.denomB() }, (_, i) => i)
  );
  readonly fractionsAreEquivalent = computed(() => {
    const a = this.shadedA() / this.denomA();
    const b = this.shadedB() / this.denomB();
    return this.shadedA() > 0 && Math.abs(a - b) < 0.0001;
  });

  constructor() {
    effect(() => {
      const hint = this.conceptHint().toLowerCase();
      const g = this.gradeLevel();

      if (hint.includes('fraction') || hint.includes('half') || hint.includes('equiv')) {
        this.activeTab.set('fractions');
      } else if (
        hint.includes('multipl') ||
        hint.includes('array') ||
        hint.includes('area') ||
        hint.includes('product')
      ) {
        this.activeTab.set('array');
      } else if (hint.includes('ten_frame') || hint.includes('within_20') || g <= 1) {
        this.activeTab.set('tenframes');
      } else {
        this.activeTab.set('scratchpad');
      }
      this.showToolSwitcher.set(false);
    });
  }

  ngAfterViewInit(): void {
    if (this.activeTab() === 'scratchpad') {
      setTimeout(() => this.redrawCanvas(), 0);
    }
  }

  selectTab(tab: ToolTab): void {
    this.activeTab.set(tab);
    this.showToolSwitcher.set(false);
    if (tab === 'scratchpad') {
      setTimeout(() => this.redrawCanvas(), 0);
    }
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

    // Light classroom dot grid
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

  // --- Ten-Frames Handlers ---
  toggleFrameCell(index: number): void {
    const brush = this.activeCounterColor();
    this.tenFrameCells.update((cells) =>
      cells.map((val, idx) => (idx === index ? (val === brush ? 'empty' : brush) : val))
    );
  }

  clearTenFrames(): void {
    this.tenFrameCells.set(Array(20).fill('empty'));
  }

  // --- Array Builder Handlers ---
  changeRows(delta: number): void {
    this.arrayRows.update((v) => Math.max(1, Math.min(10, v + delta)));
  }

  changeCols(delta: number): void {
    this.arrayCols.update((v) => Math.max(1, Math.min(10, v + delta)));
  }

  // --- Fraction Bars Handlers ---
  changeDenomA(delta: number): void {
    this.denomA.update((d) => {
      const next = Math.max(2, Math.min(12, d + delta));
      if (this.shadedA() > next) this.shadedA.set(next);
      return next;
    });
  }

  changeDenomB(delta: number): void {
    this.denomB.update((d) => {
      const next = Math.max(2, Math.min(12, d + delta));
      if (this.shadedB() > next) this.shadedB.set(next);
      return next;
    });
  }

  tapSegmentA(index: number): void {
    const wasEquiv = this.fractionsAreEquivalent();
    const clickedCount = index + 1;
    this.shadedA.set(this.shadedA() === clickedCount ? index : clickedCount);
    if (!wasEquiv && this.fractionsAreEquivalent()) {
      this.celebrationService.celebrateQuickWin(
        `${this.shadedA()}/${this.denomA()} = ${this.shadedB()}/${this.denomB()}!`
      );
    }
  }

  tapSegmentB(index: number): void {
    const wasEquiv = this.fractionsAreEquivalent();
    const clickedCount = index + 1;
    this.shadedB.set(this.shadedB() === clickedCount ? index : clickedCount);
    if (!wasEquiv && this.fractionsAreEquivalent()) {
      this.celebrationService.celebrateQuickWin(
        `${this.shadedA()}/${this.denomA()} = ${this.shadedB()}/${this.denomB()}!`
      );
    }
  }
}
