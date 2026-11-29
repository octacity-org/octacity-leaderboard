import { createMemo, For, Show } from "solid-js";
import { BONUS_LABELS, BONUS_POINTS } from "../lib/bonus";
import { EVENT_META, fmt } from "../lib/format";
import { type ScoreBreakdown, WEIGHTS } from "../lib/rank";

/** Where a score comes from, one row per contribution type and bonus. */
export function Breakdown(props: { title: string; note: string; breakdown: ScoreBreakdown }) {
  const rows = createMemo(() => [
    ...props.breakdown.contributions.map((row) => ({
      label: EVENT_META[row.type].label,
      tone: EVENT_META[row.type].tone,
      count: row.count,
      each: WEIGHTS[row.type],
      points: row.points,
      bonus: false,
    })),
    ...props.breakdown.bonuses.map((row) => ({
      label: BONUS_LABELS[row.type],
      tone: "bonus",
      count: row.count,
      each: BONUS_POINTS[row.type],
      points: row.points,
      bonus: true,
    })),
  ]);
  const max = createMemo(() => Math.max(1, ...rows().map((row) => row.points)));

  return (
    <section class="panel breakdown" aria-label={props.title}>
      <header class="panel-head">
        <h2>{props.title}</h2>
        <p>{props.note}</p>
      </header>
      <Show when={rows().length} fallback={<p class="calm">No points yet.</p>}>
        <table class="ledger breakdown-table">
          <thead>
            <tr>
              <th scope="col">Source</th>
              <th scope="col" class="num">Count</th>
              <th scope="col" class="num">Points</th>
            </tr>
          </thead>
          <tbody>
            <For each={rows()}>
              {(row) => (
                <tr class={{ "breakdown-bonus": row.bonus }}>
                  <td>
                    <span class={["breakdown-dot", `tone-${row.tone}`]} aria-hidden="true" />
                    {row.bonus ? "+ " : ""}
                    {row.label}
                  </td>
                  <td class="num">
                    {fmt(row.count)} <span class="dim">× {row.each}</span>
                  </td>
                  <td class="num score">
                    {fmt(row.points)}
                    <span class="bar" aria-hidden="true">
                      <span style={{ width: `${(row.points / max()) * 100}%` }} />
                    </span>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td />
              <td class="num score">{fmt(props.breakdown.total)}</td>
            </tr>
          </tfoot>
        </table>
      </Show>
    </section>
  );
}
