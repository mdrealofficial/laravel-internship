import React, { useState, useEffect } from 'react';
import { format, parse, isValid, setMonth, setYear } from 'date-fns';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

interface CreativeDatePickerProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const CreativeDatePicker: React.FC<CreativeDatePickerProps> = ({
  value,
  onChange,
  placeholder = 'Select a date',
  className,
}) => {
  const [open, setOpen] = useState(false);

  const parsedDate = value ? parse(value, 'yyyy-MM-dd', new Date()) : undefined;
  const selectedDate = parsedDate && isValid(parsedDate) ? parsedDate : undefined;

  const [viewMonth, setViewMonth] = useState<Date>(selectedDate || new Date(2000, 0, 1));

  useEffect(() => {
    if (selectedDate) {
      setViewMonth(selectedDate);
    }
  }, [value]);

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: currentYear + 10 - 1940 + 1 }, (_, i) => currentYear + 10 - i);

  const handleSelect = (day: Date | undefined) => {
    if (!day) return;
    onChange(format(day, 'yyyy-MM-dd'));
    setOpen(false);
  };

  const handleMonthChange = (monthIndex: string) => {
    setViewMonth(setMonth(viewMonth, Number(monthIndex)));
  };

  const handleYearChange = (year: string) => {
    setViewMonth(setYear(viewMonth, Number(year)));
  };

  const handlePrevMonth = () => {
    const prev = new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1);
    setViewMonth(prev);
  };

  const handleNextMonth = () => {
    const next = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1);
    setViewMonth(next);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'group flex w-full items-center justify-between rounded-xl border border-input bg-background px-3 py-2.5 text-left text-sm shadow-sm transition-all',
            'hover:border-indigo-300 hover:bg-indigo-50/20 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500',
            className
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-100">
              <CalendarIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              {selectedDate ? (
                <div className="flex flex-col">
                  <span className="font-semibold text-gray-900 leading-tight truncate">
                    {format(selectedDate, 'MMMM d, yyyy')}
                  </span>
                  <span className="text-[11px] text-muted-foreground leading-tight">
                    {format(selectedDate, 'EEEE')}
                  </span>
                </div>
              ) : (
                <span className="text-muted-foreground font-normal">
                  {placeholder || 'Pick a date'}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {selectedDate && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.stopPropagation();
                    onChange('');
                  }
                }}
                className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                title="Clear date"
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
          </div>
        </button>
      </PopoverTrigger>

      <PopoverContent className="w-auto p-0 rounded-2xl border border-slate-200/80 shadow-xl overflow-hidden" align="start">
        {/* Header with Month & Year Selectors */}
        <div className="flex items-center justify-between gap-2 bg-slate-50/80 border-b border-slate-100 px-3 py-2.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-lg hover:bg-white shadow-none"
            onClick={handlePrevMonth}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <div className="flex items-center gap-1.5">
            <Select value={String(viewMonth.getMonth())} onValueChange={handleMonthChange}>
              <SelectTrigger className="h-7 w-[112px] text-xs font-semibold bg-white border-slate-200 rounded-lg px-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {MONTHS.map((m, idx) => (
                  <SelectItem key={m} value={String(idx)} className="text-xs">
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={String(viewMonth.getFullYear())} onValueChange={handleYearChange}>
              <SelectTrigger className="h-7 w-[80px] text-xs font-semibold bg-white border-slate-200 rounded-lg px-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {years.map((y) => (
                  <SelectItem key={y} value={String(y)} className="text-xs">
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-lg hover:bg-white shadow-none"
            onClick={handleNextMonth}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Calendar Grid */}
        <Calendar
          mode="single"
          selected={selectedDate}
          onSelect={handleSelect}
          month={viewMonth}
          onMonthChange={setViewMonth}
          classNames={{
            caption: 'hidden',
            nav: 'hidden',
            head_cell: 'text-muted-foreground rounded-md w-9 font-medium text-[11px] uppercase',
            day_selected:
              'bg-indigo-600 text-white hover:bg-indigo-700 hover:text-white focus:bg-indigo-600 focus:text-white rounded-lg font-semibold shadow-sm',
            day_today: 'bg-indigo-50 text-indigo-700 font-semibold rounded-lg',
            day: 'h-9 w-9 p-0 font-normal rounded-lg hover:bg-slate-100 aria-selected:opacity-100 transition-colors',
          }}
        />

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-3 py-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => {
              onChange('');
              setOpen(false);
            }}
          >
            Clear
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50"
            onClick={() => {
              const today = new Date();
              setViewMonth(today);
              onChange(format(today, 'yyyy-MM-dd'));
              setOpen(false);
            }}
          >
            Today
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};
