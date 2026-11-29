import { createMemo, For } from "solid-js";
import { fmt, monthLabel } from "../lib/format";

/** Month-by-month bars, oldest on the left. */
export function History(props: { title: string; note: string; rows: { month: string; score: number }[]; unit?: string }) {
  const max = createMemo(() => Math.max(1, ...props.rows.map((row) => row.score)));
  const unit = () => props.unit ?? "pts";
  return (
    <section class="panel history" aria-label={props.title}>
      <header class="panel-head">
        <h2>{props.title}</h2>
        <p>{props.note}</p>
      </header>
      <ol class="history-bars" style={{ "--months": props.rows.length }}>
        <For each={props.rows}>
          {(row) => (
            <li title={`${monthLabel(row.month)}: ${fmt(row.score)} ${unit()}`}>
              <span class="history-value">{row.score ? fmt(row.score) : ""}</span>
              <span class="history-bar" style={{ height: `${(row.score / max()) * 100}%` }} />
              <span class="history-month">{monthLabel(row.month, "short").replace(" ", "\n")}</span>
            </li>
          )}
        </For>
      </ol>
    </section>
  );
}
