import { useMemo, useState } from 'react';
import { Calendar, CalendarClock, ChevronDown, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { useI18n } from '../locales';
import { formatDateOnly, formatDateTime } from '../utils/formatters';

interface DateTimePickerProps {
  id?: string;
  mode: 'date' | 'datetime';
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  ariaLabel?: string;
  className?: string;
}

interface ParsedDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

interface ParsedDateTimeParts extends ParsedDateParts {
  hour24: number; // 0..23
  minute: number; // 0..59
}

interface CalendarCell {
  year: number;
  month: number;
  day: number;
  inCurrentMonth: boolean;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseDateParts(raw: string): ParsedDateParts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function parseDateTimeParts(raw: string): ParsedDateTimeParts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour24 = Number(m[4]);
  const minute = Number(m[5]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour24 > 23 || minute > 59) return null;
  return { year, month, day, hour24, minute };
}

function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function formatIsoDateTime(
  year: number,
  month: number,
  day: number,
  hour24: number,
  minute: number,
): string {
  return `${year}-${pad2(month)}-${pad2(day)}T${pad2(hour24)}:${pad2(minute)}`;
}

function getTodayParts(): ParsedDateTimeParts {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
    hour24: now.getHours(),
    minute: now.getMinutes(),
  };
}

function buildCalendarGrid(year: number, month: number): CalendarCell[] {
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(year, month, 0).getDate();
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const daysInPrevMonth = new Date(prevYear, prevMonth, 0).getDate();
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;

  const cells: CalendarCell[] = [];

  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    cells.push({
      year: prevYear,
      month: prevMonth,
      day: daysInPrevMonth - i,
      inCurrentMonth: false,
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      year,
      month,
      day: d,
      inCurrentMonth: true,
    });
  }

  let nextDay = 1;
  while (cells.length < 42) {
    cells.push({
      year: nextYear,
      month: nextMonth,
      day: nextDay++,
      inCurrentMonth: false,
    });
  }

  return cells;
}

const HOURS_12 = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => i);
const QUICK_MINUTES = [0, 15, 30, 45];

export function DateTimePicker({
  id,
  mode,
  value,
  onChange,
  placeholder,
  allowClear = false,
  ariaLabel,
  className = '',
}: DateTimePickerProps) {
  const { t, lang, dir } = useI18n();
  const locale = lang === 'en' ? 'en-US' : 'ar-u-nu-latn';
  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'days' | 'months'>('days');

  const today = getTodayParts();
  const [viewYear, setViewYear] = useState(today.year);
  const [viewMonth, setViewMonth] = useState(today.month);
  const [draftYear, setDraftYear] = useState(today.year);
  const [draftMonth, setDraftMonth] = useState(today.month);
  const [draftDay, setDraftDay] = useState(today.day);
  const [draftHour24, setDraftHour24] = useState(today.hour24);
  const [draftMinute, setDraftMinute] = useState(today.minute);

  const openPicker = () => {
    const fallback = getTodayParts();
    if (mode === 'datetime') {
      const parsed = parseDateTimeParts(value) ?? fallback;
      setDraftYear(parsed.year);
      setDraftMonth(parsed.month);
      setDraftDay(parsed.day);
      setDraftHour24(parsed.hour24);
      setDraftMinute(parsed.minute);
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    } else {
      const parsed = parseDateParts(value);
      const base = parsed ?? { year: fallback.year, month: fallback.month, day: fallback.day };
      setDraftYear(base.year);
      setDraftMonth(base.month);
      setDraftDay(base.day);
      setViewYear(base.year);
      setViewMonth(base.month);
    }
    setViewMode('days');
    setOpen(true);
  };

  const weekdayLabels = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, {
      calendar: 'gregory',
      weekday: 'short',
    });
    // Jan 4, 2026 is a Sunday
    return Array.from({ length: 7 }, (_, i) => formatter.format(new Date(2026, 0, 4 + i)));
  }, [locale]);

  const monthLabels = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, {
      calendar: 'gregory',
      month: 'short',
    });
    return Array.from({ length: 12 }, (_, i) => formatter.format(new Date(2026, i, 1)));
  }, [locale]);

  const currentHeaderLabel = useMemo(() => {
    return new Intl.DateTimeFormat(locale, {
      calendar: 'gregory',
      month: 'long',
      year: 'numeric',
    }).format(new Date(viewYear, viewMonth - 1, 1));
  }, [locale, viewYear, viewMonth]);

  const calendarCells = useMemo(
    () => buildCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const displayText = useMemo(() => {
    if (!value) {
      return placeholder ?? (mode === 'datetime' ? t.picker.selectDateTime : t.picker.selectDate);
    }
    if (mode === 'date') {
      return formatDateOnly(value, lang) || value;
    }
    const parsed = parseDateTimeParts(value);
    if (!parsed) return value;
    return formatDateTime(
      new Date(parsed.year, parsed.month - 1, parsed.day, parsed.hour24, parsed.minute),
      lang,
    );
  }, [value, mode, placeholder, lang, t.picker.selectDate, t.picker.selectDateTime]);

  const goToPrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (cell: CalendarCell) => {
    if (mode === 'date') {
      onChange(formatIsoDate(cell.year, cell.month, cell.day));
      setOpen(false);
      return;
    }
    setDraftYear(cell.year);
    setDraftMonth(cell.month);
    setDraftDay(cell.day);
    if (!cell.inCurrentMonth) {
      setViewYear(cell.year);
      setViewMonth(cell.month);
    }
  };

  const handleToday = () => {
    const now = getTodayParts();
    if (mode === 'date') {
      onChange(formatIsoDate(now.year, now.month, now.day));
      setOpen(false);
      return;
    }
    setDraftYear(now.year);
    setDraftMonth(now.month);
    setDraftDay(now.day);
    setDraftHour24(now.hour24);
    setDraftMinute(now.minute);
    setViewYear(now.year);
    setViewMonth(now.month);
  };

  const handleApplyDateTime = () => {
    onChange(formatIsoDateTime(draftYear, draftMonth, draftDay, draftHour24, draftMinute));
    setOpen(false);
  };

  const isPm = draftHour24 >= 12;
  const hour12 = draftHour24 % 12 === 0 ? 12 : draftHour24 % 12;

  const setHour12 = (nextHour12: number, pmState = isPm) => {
    const normalized12 = nextHour12 % 12;
    setDraftHour24(pmState ? normalized12 + 12 : normalized12);
  };

  const setPeriod = (pmState: boolean) => {
    if (pmState === isPm) return;
    setHour12(hour12, pmState);
  };

  const hasClearButton = allowClear && Boolean(value);

  return (
    <>
      <div className="relative flex items-center">
        <Button
          id={id}
          type="button"
          variant="outline"
          aria-label={ariaLabel}
          onClick={openPicker}
          className={`w-full h-10 justify-between font-normal px-3 border-input bg-background hover:bg-muted/35 text-start ${
            hasClearButton ? 'pe-9' : ''
          } ${className}`}
        >
          <span
            className={`truncate text-sm ${
              value ? 'text-foreground font-medium tabular-nums' : 'text-muted-foreground'
            }`}
          >
            {displayText}
          </span>
          {mode === 'datetime' ? (
            <CalendarClock className="size-4 text-muted-foreground shrink-0" />
          ) : (
            <Calendar className="size-4 text-muted-foreground shrink-0" />
          )}
        </Button>

        {hasClearButton && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            aria-label={t.picker.clearBtn}
            title={t.picker.clearBtn}
            className="absolute end-8 top-1/2 -translate-y-1/2 size-6 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <Dialog open={open} onOpenChange={(isOpen) => !isOpen && setOpen(false)}>
        <DialogContent
          dir={dir}
          showCloseButton={false}
          className="sm:max-w-[360px] p-4 gap-3.5"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>
              {mode === 'datetime' ? t.picker.dateTimeDialogTitle : t.picker.dateDialogTitle}
            </DialogTitle>
          </DialogHeader>

          {/* Month & Year Navigation Bar */}
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="size-9 shrink-0"
              onClick={goToPrevMonth}
              aria-label={t.picker.prevMonthAria}
            >
              {dir === 'rtl' ? (
                <ChevronRight className="size-4" />
              ) : (
                <ChevronLeft className="size-4" />
              )}
            </Button>

            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'days' ? 'months' : 'days'))}
              aria-label={t.picker.switchMonthsAria}
              className="h-9 px-3 rounded-lg hover:bg-accent hover:text-accent-foreground transition-colors inline-flex items-center gap-1.5 text-sm font-bold text-foreground cursor-pointer"
            >
              <span>{currentHeaderLabel}</span>
              <ChevronDown
                className={`size-3.5 text-muted-foreground transition-transform ${
                  viewMode === 'months' ? 'rotate-180' : ''
                }`}
              />
            </button>

            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="size-9 shrink-0"
              onClick={goToNextMonth}
              aria-label={t.picker.nextMonthAria}
            >
              {dir === 'rtl' ? (
                <ChevronLeft className="size-4" />
              ) : (
                <ChevronRight className="size-4" />
              )}
            </Button>
          </div>

          {viewMode === 'days' ? (
            <div className="space-y-1.5">
              {/* Weekday Headers */}
              <div className="grid grid-cols-7 gap-1 text-center">
                {weekdayLabels.map((label, idx) => (
                  <div
                    key={idx}
                    className="h-7 flex items-center justify-center text-[11px] font-semibold text-muted-foreground"
                  >
                    {label}
                  </div>
                ))}
              </div>

              {/* 42-Day Calendar Matrix */}
              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((cell) => {
                  const hasSelectedDate = mode === 'datetime' || Boolean(value);
                  const isSelected =
                    hasSelectedDate &&
                    cell.year === draftYear &&
                    cell.month === draftMonth &&
                    cell.day === draftDay;
                  const isToday =
                    cell.year === today.year &&
                    cell.month === today.month &&
                    cell.day === today.day;

                  return (
                    <button
                      key={`${cell.year}-${cell.month}-${cell.day}`}
                      type="button"
                      onClick={() => handleSelectDay(cell)}
                      aria-pressed={isSelected}
                      className={`h-9 rounded-md text-xs font-mono-num tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-primary text-primary-foreground font-bold shadow-xs'
                          : isToday
                            ? 'border border-primary/70 bg-accent text-accent-foreground font-semibold'
                            : cell.inCurrentMonth
                              ? 'text-foreground hover:bg-accent hover:text-accent-foreground'
                              : 'text-muted-foreground/45 hover:bg-muted/50'
                      }`}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3 py-1">
              {/* Year Stepper */}
              <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/35 p-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-8"
                  onClick={() => setViewYear((y) => y - 1)}
                  aria-label={t.picker.prevYearAria}
                >
                  {dir === 'rtl' ? (
                    <ChevronRight className="size-4" />
                  ) : (
                    <ChevronLeft className="size-4" />
                  )}
                </Button>
                <span className="text-sm font-bold font-mono-num tabular-nums">{viewYear}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-8"
                  onClick={() => setViewYear((y) => y + 1)}
                  aria-label={t.picker.nextYearAria}
                >
                  {dir === 'rtl' ? (
                    <ChevronLeft className="size-4" />
                  ) : (
                    <ChevronRight className="size-4" />
                  )}
                </Button>
              </div>

              {/* 12 Months Grid */}
              <div className="grid grid-cols-3 gap-1.5">
                {monthLabels.map((mLabel, idx) => {
                  const mNum = idx + 1;
                  const isActiveMonth = viewMonth === mNum;
                  return (
                    <button
                      key={mNum}
                      type="button"
                      onClick={() => {
                        setViewMonth(mNum);
                        setViewMode('days');
                      }}
                      className={`h-10 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        isActiveMonth
                          ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                          : 'border border-border/70 bg-card text-foreground hover:bg-accent hover:text-accent-foreground'
                      }`}
                    >
                      {mLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sleek Time Picker (when mode === 'datetime') */}
          {mode === 'datetime' && (
            <>
              <Separator />
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Clock className="size-3.5 text-muted-foreground" />
                    <span>{t.picker.timeLabel}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleToday}
                    className="text-xs font-semibold text-accent-foreground hover:underline cursor-pointer"
                  >
                    {t.picker.nowBtn}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div dir="ltr" className="flex items-center gap-1.5 flex-1">
                    <Select
                      value={String(hour12)}
                      onValueChange={(val) => val && setHour12(Number(val))}
                    >
                      <SelectTrigger
                        aria-label={t.picker.hourLabel}
                        className="h-9 flex-1 justify-center font-mono-num tabular-nums font-semibold text-sm bg-background"
                      >
                        <SelectValue>{pad2(hour12)}</SelectValue>
                      </SelectTrigger>
                      <SelectContent className="max-h-56">
                        {HOURS_12.map((h) => (
                          <SelectItem
                            key={h}
                            value={String(h)}
                            className="font-mono-num tabular-nums"
                          >
                            {pad2(h)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <span className="text-sm font-bold text-muted-foreground">:</span>

                    <Select
                      value={String(draftMinute)}
                      onValueChange={(val) => val !== null && setDraftMinute(Number(val))}
                    >
                      <SelectTrigger
                        aria-label={t.picker.minuteLabel}
                        className="h-9 flex-1 justify-center font-mono-num tabular-nums font-semibold text-sm bg-background"
                      >
                        <SelectValue>{pad2(draftMinute)}</SelectValue>
                      </SelectTrigger>
                      <SelectContent className="max-h-56">
                        {MINUTES_60.map((m) => (
                          <SelectItem
                            key={m}
                            value={String(m)}
                            className="font-mono-num tabular-nums"
                          >
                            {pad2(m)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* AM / PM Segmented Toggle */}
                  <div className="inline-flex items-center rounded-lg bg-muted/60 p-1 border shrink-0">
                    <button
                      type="button"
                      onClick={() => setPeriod(false)}
                      className={`h-7 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        !isPm
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {t.picker.amLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPeriod(true)}
                      className={`h-7 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        isPm
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {t.picker.pmLabel}
                    </button>
                  </div>
                </div>

                {/* Quick Minute Quarters */}
                <div dir="ltr" className="grid grid-cols-4 gap-1.5">
                  {QUICK_MINUTES.map((qm) => {
                    const active = draftMinute === qm;
                    return (
                      <button
                        key={qm}
                        type="button"
                        onClick={() => setDraftMinute(qm)}
                        className={`h-7 rounded-md text-[11px] font-mono-num tabular-nums border transition-colors cursor-pointer ${
                          active
                            ? 'border-primary bg-accent text-accent-foreground font-semibold'
                            : 'border-border/70 bg-muted/30 text-muted-foreground hover:text-foreground hover:bg-muted/60'
                        }`}
                      >
                        :{pad2(qm)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <DialogFooter className="mt-1 pt-3 flex-row items-center justify-between gap-2 sm:justify-between">
            {mode === 'date' ? (
              <>
                <div className="flex items-center gap-1.5">
                  <Button type="button" variant="outline" size="sm" className="h-9" onClick={handleToday}>
                    {t.picker.todayBtn}
                  </Button>
                  {allowClear && value && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-9 text-muted-foreground"
                      onClick={() => {
                        onChange('');
                        setOpen(false);
                      }}
                    >
                      {t.picker.clearBtn}
                    </Button>
                  )}
                </div>
                <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => setOpen(false)}>
                  {t.picker.closeBtn}
                </Button>
              </>
            ) : (
              <>
                <Button type="button" variant="outline" size="sm" className="h-9 flex-1" onClick={() => setOpen(false)}>
                  {t.picker.cancelBtn}
                </Button>
                <Button type="button" size="sm" className="h-9 flex-1" onClick={handleApplyDateTime}>
                  {t.picker.applyBtn}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
