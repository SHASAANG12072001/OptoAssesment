import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { Direction } from '../types';

interface DirectionPadProps {
  onSelect: (direction: Direction) => void;
  disabled?: boolean;
  highlightCorrect?: Direction | null;
  highlightSelected?: Direction | null;
}

const ORDER: { dir: Direction; label: string; icon: typeof ArrowRight }[] = [
  { dir: 'LEFT', label: 'LEFT', icon: ArrowLeft },
  { dir: 'UP', label: 'UP', icon: ArrowUp },
  { dir: 'DOWN', label: 'DOWN', icon: ArrowDown },
  { dir: 'RIGHT', label: 'RIGHT', icon: ArrowRight },
];

export function DirectionPad({
  onSelect,
  disabled = false,
  highlightCorrect = null,
  highlightSelected = null,
}: DirectionPadProps) {
  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {ORDER.map(({ dir, label, icon: Icon }) => {
          const isCorrectHighlight = highlightCorrect === dir;
          const isWrongSelected =
            highlightSelected === dir && highlightCorrect !== null && highlightCorrect !== dir;

          let btnStyle =
            'border-slate-300 bg-white text-slate-900 hover:border-blue-600 hover:bg-blue-50 hover:text-blue-800';
          if (isCorrectHighlight) {
            btnStyle = 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/30';
          } else if (isWrongSelected) {
            btnStyle = 'border-rose-600 bg-rose-50 text-rose-900 ring-2 ring-rose-500/30';
          } else if (disabled) {
            btnStyle = 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed';
          }

          return (
            <button
              key={dir}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(dir)}
              className={`flex h-14 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${btnStyle}`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2.5 text-center text-xs text-slate-500">
        {disabled
          ? 'Observe the stimulus carefully. Buttons unlock when recall begins.'
          : 'Click a button or press Arrow keys to respond.'}
      </p>
    </div>
  );
}
