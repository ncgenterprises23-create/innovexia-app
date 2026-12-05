export function crmLeadHasOutcomeRibbon(outcome?: string): boolean {
  const o = String(outcome || 'open').trim().toLowerCase();
  return o === 'won' || o === 'lost';
}

/** Corner ribbon for won / lost leads on the pipeline board. */
export default function CrmLeadOutcomeRibbon({ outcome }: { outcome?: string }) {
  const o = String(outcome || 'open').trim().toLowerCase();
  if (o !== 'won' && o !== 'lost') return null;

  const isWon = o === 'won';
  const label = isWon ? 'WON' : 'LOST';
  const shadowStrip = isWon
    ? 'bg-emerald-950/55'
    : 'bg-red-950/55';
  const face = isWon
    ? 'bg-gradient-to-br from-emerald-800 via-emerald-500 to-teal-300 ring-1 ring-emerald-200/40'
    : 'bg-gradient-to-br from-red-800 via-rose-600 to-orange-400 ring-1 ring-red-200/35';

  return (
    <div className="pointer-events-none absolute inset-0 z-[3] overflow-hidden rounded-[inherit]" aria-hidden>
      <div className="absolute top-0 right-0 w-[6.25rem] h-[6.25rem] overflow-hidden">
        <span
          className={`absolute block top-[0.92rem] -right-[2.45rem] w-[10rem] rotate-45 py-[5px] ${shadowStrip}`}
        />
        <span
          className={`absolute block top-[0.58rem] -right-[2.2rem] w-[9.25rem] rotate-45 text-center text-[10px] font-black tracking-[0.22em] py-[6px] text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)] shadow-lg ${face}`}
        >
          <span className="relative z-[1]">{label}</span>
          <span
            className={`absolute inset-x-2 top-[2px] h-[2px] rounded-full opacity-60 ${
              isWon ? 'bg-gradient-to-r from-transparent via-white/70 to-transparent' : 'bg-gradient-to-r from-transparent via-white/55 to-transparent'
            }`}
          />
        </span>
      </div>
    </div>
  );
}