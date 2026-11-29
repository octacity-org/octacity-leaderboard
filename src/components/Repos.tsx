import { createMemo, For, Show } from "solid-js";
import { bonusesFor } from "../lib/bonus";
import { dayLabel, EVENT_META, fmt, monthLabel, monthName } from "../lib/format";
import { categoryStandings, countable, countByType, inPeriod, monthOf } from "../lib/rank";
import type { ActivityEvent, LeaderboardData } from "../lib/types";
import { IssueRow } from "./Backlog";
import { History } from "./History";
import { Member, personOf, repoHref } from "./Member";
import { createPage, Pager } from "./Pager";

const RECENT = 12;
const TOP_CONTRIBUTORS = 10;
/** Open issues per page. */
const ISSUE_PAGE = 20;

function byRepo(events: ActivityEvent[]): Map<string, ActivityEvent[]> {
  const groups = new Map<string, ActivityEvent[]>();
  for (const event of events) {
    const list = groups.get(event.repo);
    if (list) list.push(event);
    else groups.set(event.repo, [event]);
  }
  return groups;
}

/** Every collected repository with its activity in the period. */
export function Repos(props: { data: LeaderboardData; period: string }) {
  const rows = createMemo(() => {
    const all = byRepo(props.data.events);
    const open = new Map<string, number>();
    for (const issue of props.data.backlog) open.set(issue.repo, (open.get(issue.repo) ?? 0) + 1);
    return props.data.repos
      .map((repo) => {
        const events = countable(inPeriod(all.get(repo.name) ?? [], props.period));
        return {
          repo,
          contributions: events.length,
          contributors: new Set(events.map((event) => event.actor)).size,
          counts: countByType(events),
          open: open.get(repo.name) ?? 0,
          allTime: (all.get(repo.name) ?? []).length,
        };
      })
      .sort((a, b) => b.contributions - a.contributions || b.allTime - a.allTime || a.repo.name.localeCompare(b.repo.name));
  });

  return (
    <section class="panel repos" aria-labelledby="repos-title">
      <header class="panel-head">
        <h2 id="repos-title">Repositories</h2>
        <p>
          {fmt(rows().filter((row) => row.contributions).length)} of {fmt(rows().length)} public repositories had activity in{" "}
          {props.period === "all" ? "total" : monthLabel(props.period)}.
        </p>
      </header>
      <table class="ledger">
        <thead>
          <tr>
            <th scope="col">Repository</th>
            <th scope="col" class="num">People</th>
            <th scope="col" class="num wide">Commits</th>
            <th scope="col" class="num wide">Merged</th>
            <th scope="col" class="num wide">Reviews</th>
            <th scope="col" class="num wide">Issues</th>
            <th scope="col" class="num wide">Open issues</th>
            <th scope="col" class="num">Contributions</th>
          </tr>
        </thead>
        <tbody>
          <For each={rows()}>
            {(row) => (
              <tr class={{ "repo-quiet": !row.contributions }}>
                <td>
                  <a class="repo-name" href={repoHref(row.repo.name)}>
                    {row.repo.name}
                  </a>
                  <Show when={row.repo.archived}>
                    <span class="team-tag">Archived</span>
                  </Show>
                  <Show when={row.repo.description}>{(text) => <p class="repo-description">{text()}</p>}</Show>
                </td>
                <td class="num">{fmt(row.contributors)}</td>
                <td class="num wide">{fmt(row.counts.commit)}</td>
                <td class="num wide">{fmt(row.counts.pr_merged)}</td>
                <td class="num wide">{fmt(row.counts.review)}</td>
                <td class="num wide">{fmt(row.counts.issue_opened)}</td>
                <td class="num wide">{fmt(row.open)}</td>
                <td class="num score">{fmt(row.contributions)}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </section>
  );
}

export function RepoPage(props: { data: LeaderboardData; name: string; months: string[] }) {
  const repo = () => props.data.repos.find((r) => r.name === props.name);
  return (
    <Show
      when={repo()}
      fallback={
        <section class="profile">
          <p class="calm log-empty">
            “{props.name}” is not a collected repository. <a class="link" href="#/repos">See all repositories</a>
          </p>
        </section>
      }
    >
      <RepoBody data={props.data} name={props.name} months={props.months} />
    </Show>
  );
}

function RepoBody(props: { data: LeaderboardData; name: string; months: string[] }) {
  const repo = () => props.data.repos.find((r) => r.name === props.name)!;
  // Events are stored newest first.
  const events = createMemo(() => props.data.events.filter((event) => event.repo === props.name));
  const bonuses = createMemo(() => bonusesFor(props.data).filter((bonus) => bonus.repo === props.name));
  const counts = createMemo(() => countByType(events()));
  const issues = createMemo(() =>
    props.data.backlog.filter((issue) => issue.repo === props.name).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
  const contributors = createMemo(() => categoryStandings(events(), props.data.members, "overall", bonuses()));
  const guests = createMemo(() => {
    const members = new Set(props.data.members);
    return new Set(events().filter((event) => !members.has(event.actor)).map((event) => event.actor)).size;
  });
  const history = createMemo(() => {
    const tally = new Map<string, number>();
    for (const event of countable(events())) tally.set(monthOf(event.at), (tally.get(monthOf(event.at)) ?? 0) + 1);
    return [...props.months].sort().map((month) => ({ month, score: tally.get(month) ?? 0 }));
  });
  const month = () => props.months[0]!;
  const [page, setPage] = createPage(() => props.name);
  const pages = () => Math.ceil(issues().length / ISSUE_PAGE);

  const stats = () => [
    { label: "Ranked contributors", value: contributors().length },
    { label: "Commits", value: counts().commit },
    { label: "Merged PRs", value: counts().pr_merged },
    { label: "Reviews", value: counts().review },
    { label: "Issues opened", value: counts().issue_opened },
    { label: "Open issues", value: issues().length },
  ];

  return (
    <article class="profile">
      <a class="profile-back link" href="#/repos">
        ‹ All repositories
      </a>

      <header class="profile-hero team-hero">
        <div class="profile-id">
          <p class="eyebrow">Repository{repo().archived ? " · archived" : ""}</p>
          <h1 class="repo-title">{repo().name}</h1>
          <Show when={repo().description}>{(text) => <p class="team-description">{text()}</p>}</Show>
          <a class="profile-github" href={repo().url} target="_blank" rel="noreferrer">
            Repository on GitHub ↗{repo().stars ? ` · ★ ${fmt(repo().stars)}` : ""}
          </a>
        </div>
        <dl class="profile-scores">
          <div>
            <dt>All-time</dt>
            <dd class="profile-points">
              <strong>{fmt(countable(events()).length)}</strong> contributions
            </dd>
          </div>
          <div>
            <dt>{monthName(month())}</dt>
            <dd class="profile-points">
              <strong>{fmt(history().at(-1)?.score ?? 0)}</strong> contributions
            </dd>
          </div>
        </dl>
      </header>

      <section class="totals" aria-label="Repository totals">
        <For each={stats()}>
          {(stat) => (
            <div class="total">
              <span class="total-value">{fmt(stat.value)}</span>
              <span class="total-label">{stat.label}</span>
            </div>
          )}
        </For>
      </section>

      <History title="Activity by month" note="Contributions each UTC month, by anyone." rows={history()} unit="contributions" />

      <div class="profile-columns">
        <section class="panel profile-recent" aria-labelledby="repo-recent-title">
          <header class="panel-head">
            <h2 id="repo-recent-title">Recent activity</h2>
            <p>The latest {Math.min(RECENT, events().length)} of {fmt(events().length)} entries.</p>
          </header>
          <Show when={events().length} fallback={<p class="calm">No activity yet.</p>}>
            <ol>
              <For each={events().slice(0, RECENT)}>
                {(entry) => (
                  <li class="entry">
                    <time datetime={entry.at}>{dayLabel(entry.at)}</time>
                    <span class={["kind", `tone-${EVENT_META[entry.type].tone}`]}>{EVENT_META[entry.type].label}</span>
                    <a class="what" href={entry.url} target="_blank" rel="noreferrer">
                      {entry.title}
                    </a>
                    <span class="where">@{entry.actor}</span>
                  </li>
                )}
              </For>
            </ol>
          </Show>
        </section>

        <section class="panel" aria-labelledby="repo-people-title">
          <header class="panel-head">
            <h2 id="repo-people-title">Top contributors</h2>
            <p>
              Members ranked by points earned here, bonuses included.
              {guests() ? ` ${fmt(guests())} guest${guests() === 1 ? "" : "s"} also contributed.` : ""}
            </p>
          </header>
          <Show when={contributors().length} fallback={<p class="calm">No members have contributed yet.</p>}>
            <ol class="mini">
              <For each={contributors().slice(0, TOP_CONTRIBUTORS)}>
                {(row) => (
                  <li>
                    <span class="mini-rank">{row.rank}</span>
                    <Member person={personOf(props.data, row.login)} size={26} />
                    <span class="mini-value">
                      {fmt(row.value)}
                      <span class="bar" aria-hidden="true">
                        <span style={{ width: `${(row.value / contributors()[0]!.value) * 100}%` }} />
                      </span>
                    </span>
                  </li>
                )}
              </For>
            </ol>
          </Show>
        </section>
      </div>

      <section class="panel backlog-group repo-issues" aria-labelledby="repo-issues-title">
        <header class="panel-head">
          <h2 id="repo-issues-title">Open issues</h2>
          <p>
            {issues().length ? `${fmt(issues().length)} open, newest first. Comment on one and ask to be assigned.` : "Nothing open right now."}
          </p>
        </header>
        <Show when={issues().length}>
          <ol>
            <For each={issues().slice(page() * ISSUE_PAGE, (page() + 1) * ISSUE_PAGE)}>
              {(issue) => <IssueRow data={props.data} issue={issue} />}
            </For>
          </ol>
          <Pager page={page()} pages={pages()} onPage={setPage} label="Open issue pages" />
        </Show>
      </section>
    </article>
  );
}
