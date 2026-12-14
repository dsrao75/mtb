import type { Ranking } from '@/engines/common';
import { Metric } from '@/components/results/Results';

/** Separate rankings, each explaining ties (FR-06). */
export function RankTile({ label, ranking, labelOf, valueOf, empty }: {
  label: string; ranking: Ranking | null; labelOf: (id: string) => string; valueOf: (id: string) => string; empty: string;
}) {
  if (!ranking) return <Metric tone="muted" label={label} value="—" sub={empty} />;
  const names = ranking.winners.map(labelOf);
  return (
    <Metric
      tone={ranking.tie ? 'default' : 'good'}
      label={label}
      value={ranking.tie ? `Tie: ${names.join(', ')}` : names[0]}
      sub={ranking.tie ? `All tied at ${valueOf(ranking.winners[0]!)} — every tied option is shown.` : valueOf(ranking.winners[0]!)}
    />
  );
}
