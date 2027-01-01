import { CommonModule } from '@angular/common';
import { Component, computed, effect, input, output, signal } from '@angular/core';
import {
  DailyActivityCategory,
  DailyActivityDay,
  DailyActivityItem,
  StudentDailyActivityResponse,
} from '../../../core/models/tutor.models';

export interface SubjectMeta {
  key: DailyActivityCategory;
  label: string;
  emoji: string;
}

const SUBJECT_META_LIST: SubjectMeta[] = [
  { key: 'math', label: 'Math', emoji: '🧮' },
  { key: 'reading', label: 'Reading', emoji: '📖' },
  { key: 'quests', label: 'Quests', emoji: '⚡' },
  { key: 'finance', label: 'Money', emoji: '💰' },
  { key: 'coding', label: 'Code Lab', emoji: '💻' },
  { key: 'islamic', label: 'Islamic', emoji: '🌙' },
];

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

@Component({
  selector: 'app-daily-activity-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './daily-activity-card.component.html',
  styleUrl: './daily-activity-card.component.css',
})
export class DailyActivityCardComponent {
  readonly studentName = input<string>('Learner');
  readonly data = input<StudentDailyActivityResponse | null>(null);
  readonly loading = input<boolean>(false);
  readonly selectedDays = input<7 | 14 | 30>(14);

  readonly daysRangeChange = output<7 | 14 | 30>();

  readonly rangeOptions: Array<7 | 14 | 30> = [7, 14, 30];
  readonly subjectMeta = SUBJECT_META_LIST;

  readonly viewMode = signal<'day' | 'all'>('day');
  readonly selectedDateKey = signal<string>('');
  readonly selectedCategory = signal<'all' | DailyActivityCategory>('all');

  private lastStudentId = 0;

  readonly days = computed<DailyActivityDay[]>(() => this.data()?.days || []);

  readonly selectedDay = computed<DailyActivityDay | null>(() => {
    const list = this.days();
    if (list.length === 0) return null;
    const key = this.selectedDateKey();
    return list.find((d) => d.dateKey === key) || list[0];
  });

  readonly lastActiveDay = computed<DailyActivityDay | null>(() => {
    const key = this.data()?.lastActiveDateKey;
    if (!key) return null;
    return this.days().find((d) => d.dateKey === key) || null;
  });

  readonly availableSubjectsForDay = computed<Array<SubjectMeta & { count: number }>>(() => {
    const day = this.selectedDay();
    if (!day) return [];
    return this.subjectMeta
      .map((m) => ({ ...m, count: day.subjectCounts[m.key] || 0 }))
      .filter((m) => m.count > 0);
  });

  readonly availableSubjectsForPeriod = computed<Array<SubjectMeta & { count: number }>>(() => {
    const list = this.days();
    return this.subjectMeta
      .map((m) => ({
        ...m,
        count: list.reduce((sum, d) => sum + (d.subjectCounts[m.key] || 0), 0),
      }))
      .filter((m) => m.count > 0);
  });

  readonly filteredSelectedDayItems = computed<DailyActivityItem[]>(() => {
    const day = this.selectedDay();
    if (!day) return [];
    const cat = this.selectedCategory();
    if (cat === 'all') return day.items;
    return day.items.filter((item) => item.category === cat);
  });

  readonly activeDaysForTimeline = computed<Array<{ day: DailyActivityDay; items: DailyActivityItem[] }>>(() => {
    const cat = this.selectedCategory();
    return this.days()
      .map((day) => ({
        day,
        items: cat === 'all' ? day.items : day.items.filter((i) => i.category === cat),
      }))
      .filter((entry) => entry.items.length > 0 || (cat === 'all' && entry.day.badgesEarned.length > 0));
  });

  constructor() {
    effect(() => {
      const payload = this.data();
      if (!payload || payload.days.length === 0) return;

      const switchedStudent = payload.studentId !== this.lastStudentId;
      this.lastStudentId = payload.studentId;

      const currentKey = this.selectedDateKey();
      const stillInWindow = payload.days.some((d) => d.dateKey === currentKey);

      if (switchedStudent || !stillInWindow) {
        this.selectedDateKey.set(payload.todayKey || payload.days[0].dateKey);
        this.selectedCategory.set('all');
      }
    });
  }

  selectRange(days: 7 | 14 | 30): void {
    if (this.selectedDays() === days) return;
    this.daysRangeChange.emit(days);
  }

  setViewMode(mode: 'day' | 'all'): void {
    this.viewMode.set(mode);
    this.selectedCategory.set('all');
  }

  selectDay(dateKey: string): void {
    this.selectedDateKey.set(dateKey);
    this.selectedCategory.set('all');
  }

  jumpToLastActiveDay(): void {
    const target = this.lastActiveDay();
    if (!target) return;
    this.viewMode.set('day');
    this.selectedDateKey.set(target.dateKey);
    this.selectedCategory.set('all');
  }

  selectCategory(cat: 'all' | DailyActivityCategory): void {
    this.selectedCategory.set(cat);
  }

  shortWeekdayLabel(day: DailyActivityDay): string {
    if (day.isToday) return 'Today';
    if (day.isYesterday) return 'Yest';
    const dt = this.parseDateKey(day.dateKey);
    return dt ? WEEKDAY_SHORT[dt.getDay()] : day.dateKey;
  }

  shortMonthDay(dateKey: string): string {
    const dt = this.parseDateKey(dateKey);
    if (!dt) return dateKey;
    return `${MONTH_SHORT[dt.getMonth()]} ${dt.getDate()}`;
  }

  fullDayHeading(day: DailyActivityDay): string {
    const dt = this.parseDateKey(day.dateKey);
    const formatted = dt
      ? `${WEEKDAY_SHORT[dt.getDay()]}, ${MONTH_SHORT[dt.getMonth()]} ${dt.getDate()}`
      : day.dateKey;
    if (day.isToday) return `Today • ${formatted}`;
    if (day.isYesterday) return `Yesterday • ${formatted}`;
    return formatted;
  }

  private parseDateKey(dateKey: string): Date | null {
    const parts = String(dateKey || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
}
