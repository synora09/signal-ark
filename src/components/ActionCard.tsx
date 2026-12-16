import type { ReactNode } from 'react';

interface ActionCardProps {
  title: string;
  description: string;
  badge: string;
  icon: ReactNode;
  accent: 'sos' | 'bulletins' | 'safe';
  onClick: () => void;
}

const ACCENT_CLASSES: Record<
  ActionCardProps['accent'],
  {
    card: string;
    iconWrap: string;
    badge: string;
  }
> = {
  sos: {
    card: 'border-rose-500/40 bg-rose-950/35 hover:border-rose-400/70 hover:bg-rose-950/55 focus-visible:outline-rose-400',
    iconWrap: 'bg-rose-500/20 text-rose-300 ring-rose-500/40',
    badge: 'bg-rose-500/20 text-rose-200',
  },
  bulletins: {
    card: 'border-sky-500/40 bg-sky-950/35 hover:border-sky-400/70 hover:bg-sky-950/55 focus-visible:outline-sky-400',
    iconWrap: 'bg-sky-500/20 text-sky-300 ring-sky-500/40',
    badge: 'bg-sky-500/20 text-sky-200',
  },
  safe: {
    card: 'border-emerald-500/40 bg-emerald-950/35 hover:border-emerald-400/70 hover:bg-emerald-950/55 focus-visible:outline-emerald-400',
    iconWrap: 'bg-emerald-500/20 text-emerald-300 ring-emerald-500/40',
    badge: 'bg-emerald-500/20 text-emerald-200',
  },
};

/**
 * Large, mobile-first touch-target button card for the three primary home actions.
 */
export function ActionCard({
  title,
  description,
  badge,
  icon,
  accent,
  onClick,
}: ActionCardProps) {
  const styles = ACCENT_CLASSES[accent];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex min-h-[124px] w-full cursor-pointer flex-col justify-between rounded-2xl border p-5 text-left transition active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 ${styles.card}`}
    >
      <div className="flex w-full items-start justify-between gap-3">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ring-1 ${styles.iconWrap}`}
        >
          {icon}
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${styles.badge}`}
        >
          {badge}
        </span>
      </div>

      <div className="mt-4">
        <h2 className="text-xl font-bold text-slate-50">{title}</h2>
        <p className="mt-1 text-sm leading-snug text-slate-300">{description}</p>
      </div>
    </button>
  );
}
