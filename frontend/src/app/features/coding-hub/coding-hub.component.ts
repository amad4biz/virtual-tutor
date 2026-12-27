import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import {
  CodingBlockType,
  CodingDirection,
  CodingLevel,
  CodingOverviewResponse,
  CodingTrack,
} from '../../core/models/tutor.models';
import { CelebrationService } from '../../core/services/celebration.service';
import { CodingService } from '../../core/services/coding.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { PlatformConfigService } from '../../core/services/platform-config.service';

interface BlockMeta {
  type: CodingBlockType;
  emoji: string;
  label: string;
  shortLabel: string;
  category: 'move' | 'loop' | 'logic';
  pythonLine: string;
}

const BLOCK_CATALOG: Record<CodingBlockType, BlockMeta> = {
  forward: {
    type: 'forward',
    emoji: '⬆️',
    label: 'Move Forward',
    shortLabel: 'Forward',
    category: 'move',
    pythonLine: 'owl.move_forward()',
  },
  turn_right: {
    type: 'turn_right',
    emoji: '↪️',
    label: 'Turn Right',
    shortLabel: 'Turn Right',
    category: 'move',
    pythonLine: 'owl.turn_right()',
  },
  turn_left: {
    type: 'turn_left',
    emoji: '↩️',
    label: 'Turn Left',
    shortLabel: 'Turn Left',
    category: 'move',
    pythonLine: 'owl.turn_left()',
  },
  repeat_2: {
    type: 'repeat_2',
    emoji: '🔁',
    label: 'Repeat 2× (Next)',
    shortLabel: 'Repeat 2×',
    category: 'loop',
    pythonLine: 'for _ in range(2):',
  },
  repeat_3: {
    type: 'repeat_3',
    emoji: '🔁',
    label: 'Repeat 3× (Next)',
    shortLabel: 'Repeat 3×',
    category: 'loop',
    pythonLine: 'for _ in range(3):',
  },
  repeat_4: {
    type: 'repeat_4',
    emoji: '🔁',
    label: 'Repeat 4× (Next)',
    shortLabel: 'Repeat 4×',
    category: 'loop',
    pythonLine: 'for _ in range(4):',
  },
  if_wall_right: {
    type: 'if_wall_right',
    emoji: '🔀',
    label: 'If Wall → Turn Right',
    shortLabel: 'If Wall → Right',
    category: 'logic',
    pythonLine: 'if owl.wall_ahead(): owl.turn_right()',
  },
  if_wall_left: {
    type: 'if_wall_left',
    emoji: '🔀',
    label: 'If Wall → Turn Left',
    shortLabel: 'If Wall → Left',
    category: 'logic',
    pythonLine: 'if owl.wall_ahead(): owl.turn_left()',
  },
};

const DIR_ORDER: CodingDirection[] = ['N', 'E', 'S', 'W'];
const DIR_DELTA: Record<CodingDirection, { dr: number; dc: number }> = {
  N: { dr: -1, dc: 0 },
  E: { dr: 0, dc: 1 },
  S: { dr: 1, dc: 0 },
  W: { dr: 0, dc: -1 },
};

@Component({
  selector: 'app-coding-hub',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './coding-hub.component.html',
  styleUrl: './coding-hub.component.css',
})
export class CodingHubComponent implements OnInit, OnDestroy {
  private readonly codingService = inject(CodingService);
  private readonly dashboardService = inject(DashboardService);
  private readonly celebrationService = inject(CelebrationService);
  private readonly platformConfig = inject(PlatformConfigService);

  readonly activeStudent = this.dashboardService.activeStudent;

  readonly overview = signal<CodingOverviewResponse | null>(null);
  readonly isLoading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);

  readonly selectedTrackId = signal<string>('track-sequencing');
  readonly selectedLevelId = signal<string>('');

  // Program builder & live simulation state
  readonly program = signal<CodingBlockType[]>([]);
  readonly owlRow = signal<number>(0);
  readonly owlCol = signal<number>(0);
  readonly owlDir = signal<CodingDirection>('E');
  readonly collectedStars = signal<Set<string>>(new Set());
  readonly isRunning = signal<boolean>(false);
  readonly activeProgramIndex = signal<number>(-1);
  readonly runStatusMessage = signal<string>('');
  readonly runStatusType = signal<'idle' | 'running' | 'success' | 'oops'>('idle');
  readonly showHint = signal<boolean>(false);
  readonly showPythonCode = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);
  readonly levelWonNow = signal<boolean>(false);

  readonly tracks = computed<CodingTrack[]>(() => this.overview()?.tracks || []);
  readonly trackLevels = computed<CodingLevel[]>(() => {
    const all = this.overview()?.levels || [];
    return all.filter((l) => l.trackId === this.selectedTrackId());
  });
  readonly activeLevel = computed<CodingLevel | null>(() => {
    const all = this.overview()?.levels || [];
    if (all.length === 0) return null;
    const match = all.find((l) => l.id === this.selectedLevelId());
    return match || this.trackLevels()[0] || all[0];
  });
  readonly nextLevelInCatalog = computed<CodingLevel | null>(() => {
    const all = this.overview()?.levels || [];
    const curr = this.activeLevel();
    if (!curr) return null;
    const idx = all.findIndex((l) => l.id === curr.id);
    return idx >= 0 && idx + 1 < all.length ? all[idx + 1] : null;
  });

  readonly gridRows = computed<number[]>(() => {
    const lvl = this.activeLevel();
    return lvl ? Array.from({ length: lvl.rows }, (_, i) => i) : [];
  });
  readonly gridCols = computed<number[]>(() => {
    const lvl = this.activeLevel();
    return lvl ? Array.from({ length: lvl.cols }, (_, i) => i) : [];
  });

  readonly pythonLines = computed<string[]>(() => {
    const blocks = this.program();
    const out: string[] = [];
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b === 'repeat_2' || b === 'repeat_3' || b === 'repeat_4') {
        const count = b === 'repeat_2' ? 2 : b === 'repeat_3' ? 3 : 4;
        const next = blocks[i + 1];
        if (next && !next.startsWith('repeat_')) {
          out.push(`for _ in range(${count}):`);
          out.push(`    ${BLOCK_CATALOG[next].pythonLine}`);
          i++;
        } else {
          out.push(`for _ in range(${count}):  # add a block next!`);
        }
      } else {
        out.push(BLOCK_CATALOG[b].pythonLine);
      }
    }
    return out;
  });

  private runToken = 0;
  private lastLoadedStudentId = 0;

  constructor() {
    effect(() => {
      const studentId = this.activeStudent()?.id || 0;
      if (studentId > 0 && studentId !== this.lastLoadedStudentId) {
        this.lastLoadedStudentId = studentId;
        this.loadOverview(studentId);
      }
    });
  }

  ngOnInit(): void {
    this.platformConfig.ensureConfigLoaded().subscribe();
    const studentId = this.activeStudent()?.id || 0;
    if (studentId > 0 && studentId !== this.lastLoadedStudentId) {
      this.lastLoadedStudentId = studentId;
      this.loadOverview(studentId);
    }
  }

  ngOnDestroy(): void {
    this.runToken++;
  }

  loadOverview(studentId: number): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.codingService.getOverview(studentId).subscribe({
      next: (data) => {
        this.isLoading.set(false);
        this.overview.set(data);
        const existing = data.levels.find((l) => l.id === this.selectedLevelId());
        if (existing) {
          this.selectedTrackId.set(existing.trackId);
          return;
        }
        const firstUnfinished =
          data.levels.find((l) => l.recommendedForGrade && !l.completed) ||
          data.levels.find((l) => !l.completed) ||
          data.levels[0];
        if (firstUnfinished) {
          this.selectLevel(firstUnfinished);
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(
          err?.error?.error || 'Could not load Code Lab right now. Please try again.'
        );
      },
    });
  }

  selectTrack(trackId: string): void {
    this.stopRun();
    this.selectedTrackId.set(trackId);
    const levels = (this.overview()?.levels || []).filter((l) => l.trackId === trackId);
    const pick = levels.find((l) => !l.completed) || levels[0];
    if (pick) {
      this.selectLevel(pick);
    }
  }

  selectLevel(level: CodingLevel): void {
    this.stopRun();
    this.selectedTrackId.set(level.trackId);
    this.selectedLevelId.set(level.id);
    this.program.set(level.starterProgram ? [...level.starterProgram] : []);
    this.showHint.set(false);
    this.levelWonNow.set(false);
    this.showPythonCode.set(level.trackId === 'track-decisions' || level.trackId === 'track-debugging');
    this.resetOwlToStart(level);
  }

  private resetOwlToStart(level: CodingLevel | null): void {
    if (!level) return;
    this.owlRow.set(level.start.r);
    this.owlCol.set(level.start.c);
    this.owlDir.set(level.start.dir);
    this.collectedStars.set(new Set());
    this.activeProgramIndex.set(-1);
    this.runStatusMessage.set('');
    this.runStatusType.set('idle');
    this.levelWonNow.set(false);
  }

  blockMeta(type: CodingBlockType): BlockMeta {
    return BLOCK_CATALOG[type];
  }

  addBlock(type: CodingBlockType): void {
    if (this.isRunning() || this.program().length >= 24) return;
    this.program.update((list) => [...list, type]);
    if (this.runStatusType() === 'oops') {
      this.resetOwlToStart(this.activeLevel());
    }
  }

  removeBlockAt(index: number): void {
    if (this.isRunning()) return;
    this.program.update((list) => list.filter((_, i) => i !== index));
    if (this.runStatusType() === 'oops') {
      this.resetOwlToStart(this.activeLevel());
    }
  }

  clearProgram(): void {
    if (this.isRunning()) return;
    const lvl = this.activeLevel();
    this.program.set(lvl?.starterProgram ? [...lvl.starterProgram] : []);
    this.resetOwlToStart(lvl);
  }

  resetBoardOnly(): void {
    this.stopRun();
    this.resetOwlToStart(this.activeLevel());
  }

  stopRun(): void {
    this.runToken++;
    this.isRunning.set(false);
    this.activeProgramIndex.set(-1);
  }

  isWall(r: number, c: number): boolean {
    const lvl = this.activeLevel();
    return Boolean(lvl?.walls.some((w) => w.r === r && w.c === c));
  }

  hasUncollectedStar(r: number, c: number): boolean {
    const lvl = this.activeLevel();
    if (!lvl) return false;
    const key = `${r},${c}`;
    return lvl.stars.some((s) => s.r === r && s.c === c) && !this.collectedStars().has(key);
  }

  hasCollectedStar(r: number, c: number): boolean {
    return this.collectedStars().has(`${r},${c}`);
  }

  owlDirectionArrow(): string {
    switch (this.owlDir()) {
      case 'N':
        return '⬆️';
      case 'E':
        return '➡️';
      case 'S':
        return '⬇️';
      case 'W':
        return '⬅️';
    }
  }

  private turnDir(dir: CodingDirection, delta: 1 | -1): CodingDirection {
    const idx = DIR_ORDER.indexOf(dir);
    return DIR_ORDER[(idx + delta + 4) % 4];
  }

  private isTileBlocked(lvl: CodingLevel, r: number, c: number): boolean {
    if (r < 0 || c < 0 || r >= lvl.rows || c >= lvl.cols) return true;
    return lvl.walls.some((w) => w.r === r && w.c === c);
  }

  private waitStep(ms: number, token: number): Promise<boolean> {
    return new Promise((resolve) => {
      setTimeout(() => resolve(this.runToken === token), ms);
    });
  }

  async runProgram(): Promise<void> {
    const lvl = this.activeLevel();
    if (!lvl) return;
    if (this.isRunning()) {
      this.stopRun();
      return;
    }

    const blocks = this.program();
    if (blocks.length === 0) {
      this.runStatusType.set('oops');
      this.runStatusMessage.set('Tap some coding blocks on the right first, then press Run!');
      return;
    }

    // Expand Repeat N× blocks into concrete steps while tracking source block index
    const expandedSteps: Array<{ block: CodingBlockType; sourceIndex: number }> = [];
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b === 'repeat_2' || b === 'repeat_3' || b === 'repeat_4') {
        const count = b === 'repeat_2' ? 2 : b === 'repeat_3' ? 3 : 4;
        const next = blocks[i + 1];
        if (!next || next.startsWith('repeat_')) {
          this.runStatusType.set('oops');
          this.runStatusMessage.set(
            `Place an action block (like Move Forward) right after ${BLOCK_CATALOG[b].shortLabel}!`
          );
          return;
        }
        for (let k = 0; k < count; k++) {
          expandedSteps.push({ block: next, sourceIndex: i + 1 });
        }
        i++;
      } else {
        expandedSteps.push({ block: b, sourceIndex: i });
      }
    }

    const token = ++this.runToken;
    this.resetOwlToStart(lvl);
    this.isRunning.set(true);
    this.runStatusType.set('running');
    this.runStatusMessage.set('🦉 Running your program...');

    let r = lvl.start.r;
    let c = lvl.start.c;
    let dir: CodingDirection = lvl.start.dir;
    const collected = new Set<string>();

    for (const step of expandedSteps) {
      if (this.runToken !== token) return;
      this.activeProgramIndex.set(step.sourceIndex);

      if (step.block === 'turn_right') {
        dir = this.turnDir(dir, 1);
        this.owlDir.set(dir);
      } else if (step.block === 'turn_left') {
        dir = this.turnDir(dir, -1);
        this.owlDir.set(dir);
      } else if (step.block === 'if_wall_right' || step.block === 'if_wall_left') {
        const ahead = DIR_DELTA[dir];
        if (this.isTileBlocked(lvl, r + ahead.dr, c + ahead.dc)) {
          dir = this.turnDir(dir, step.block === 'if_wall_right' ? 1 : -1);
          this.owlDir.set(dir);
        }
      } else if (step.block === 'forward') {
        const d = DIR_DELTA[dir];
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (this.isTileBlocked(lvl, nr, nc)) {
          this.isRunning.set(false);
          this.activeProgramIndex.set(-1);
          this.runStatusType.set('oops');
          this.runStatusMessage.set(
            '🌳 Oops! Tutor Balal bumped into a tree or edge — tweak your blocks and try again!'
          );
          return;
        }
        r = nr;
        c = nc;
        this.owlRow.set(r);
        this.owlCol.set(c);

        const starKey = `${r},${c}`;
        if (lvl.stars.some((s) => s.r === r && s.c === c) && !collected.has(starKey)) {
          collected.add(starKey);
          this.collectedStars.set(new Set(collected));
        }
      }

      const ok = await this.waitStep(360, token);
      if (!ok) return;
    }

    if (this.runToken !== token) return;
    this.isRunning.set(false);
    this.activeProgramIndex.set(-1);

    if (collected.size >= lvl.stars.length) {
      this.handleLevelVictory(lvl, blocks.length);
    } else {
      this.runStatusType.set('oops');
      this.runStatusMessage.set(
        `Almost! You collected ${collected.size} of ${lvl.stars.length} stars — add or adjust blocks to reach the rest!`
      );
    }
  }

  private handleLevelVictory(lvl: CodingLevel, movesUsed: number): void {
    this.levelWonNow.set(true);
    this.runStatusType.set('success');
    const hitPar = movesUsed <= lvl.parMoves;
    this.runStatusMessage.set(
      hitPar
        ? `🏆 Amazing! Solved in ${movesUsed} blocks (Master Coder Par ≤ ${lvl.parMoves})!`
        : `🎉 Puzzle Solved in ${movesUsed} blocks! (Try ≤ ${lvl.parMoves} blocks for Master Par!)`
    );

    const studentId = this.activeStudent().id;
    if (!studentId || this.isSaving()) return;
    this.isSaving.set(true);
    this.codingService.completeLevel({ studentId, levelId: lvl.id, movesUsed }).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        this.dashboardService.loadStudents().subscribe();
        this.overview.update((curr) => {
          if (!curr) return curr;
          const updatedLevels = curr.levels.map((item) =>
            item.id === lvl.id
              ? {
                  ...item,
                  completed: true,
                  bestMoves:
                    item.bestMoves === null ? movesUsed : Math.min(item.bestMoves, movesUsed),
                }
              : item
          );
          const updatedTracks = curr.tracks.map((t) => {
            const tLevels = updatedLevels.filter((l) => l.trackId === t.id);
            const done = tLevels.filter((l) => l.completed).length;
            return { ...t, completedCount: done, completed: done >= tLevels.length };
          });
          return {
            ...curr,
            levels: updatedLevels,
            tracks: updatedTracks,
            stats: {
              completedLevels: updatedLevels.filter((l) => l.completed).length,
              totalLevels: updatedLevels.length,
              parMastered: updatedLevels.filter(
                (l) => l.completed && l.bestMoves !== null && l.bestMoves <= l.parMoves
              ).length,
              tracksCompleted: updatedTracks.filter((t) => t.completed).length,
            },
          };
        });
        this.celebrationService.celebrateBigWin({
          title: `Awesome Coding, ${this.activeStudent().name}!`,
          subtitle: `You solved "${lvl.title}" (+${res.starsAwarded} ⭐)!`,
          spokenPhrase: `Awesome coding ${this.activeStudent().name}! You solved the puzzle!`,
        });
      },
      error: () => this.isSaving.set(false),
    });
  }

  goToNextLevel(): void {
    const next = this.nextLevelInCatalog();
    if (next) {
      this.selectLevel(next);
    }
  }
}
