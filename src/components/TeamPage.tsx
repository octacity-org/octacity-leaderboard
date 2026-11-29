import { createMemo, For, Show } from "solid-js";
import { bonusesFor } from "../lib/bonus";
import { fmt, monthName } from "../lib/format";
import { countByType, inPeriod, monthlyScores, scoreBreakdown, scoreOf, teamStandings, type TeamStanding } from "../lib/rank";
import type { LeaderboardData } from "../lib/types";
import { Breakdown } from "./Breakdown";
import { History } from "./History";
import { leadOf, Member, membersOf, personOf, repoHref } from "./Member";

const TOP_REPOS = 8;

export function TeamPage(props: { data: LeaderboardData; slug: string; month: string; months: string[] }) {
  const team = () => props.data.teams.find((t) => t.slug === props.slug);
  return (
    <Show
      when={team()}
      fallback={
        <section class="profile">
          <p class="calm log-empty">
            There is no team called “{props.slug}”. <a class="link" href="#/members">See all teams</a>
          </p>
        </section>
      }
    >
      <TeamBody data={props.data} slug={props.slug} month={props.month} months={props.months} />
    </Show>
  );
}

function TeamBody(props: { data: LeaderboardData; slug: string; month: string; months: string[] }) {
  const team = () => props.data.teams.find((t) => t.slug === props.slug)!;
  const members = createMemo(() => new Set(team().members));
  const events = createMemo(() => props.data.events.filter((event) => members().has(event.actor)));
  const bonuses = createMemo(() => bonusesFor(props.data).filter((bonus) => members().has(bonus.actor)));
  const counts = createMemo(() => countByType(events()));
  const allTime = createMemo(() => teamStandings(props.data.events, props.data.teams, bonusesFor(props.data)));
  const thisMonth = createMemo(() =>
    teamStandings(inPeriod(props.data.events, props.month), props.data.teams, inPeriod(bonusesFor(props.data), props.month)),
  );
  const roster = createMemo(() =>
    membersOf(team())
      .map((login) => {
        const own = events().filter((event) => event.actor === login);
        const ownBonuses = bonuses().filter((bonus) => bonus.actor === login);
        return {
          login,
          month: scoreOf(inPeriod(own, props.month), inPeriod(ownBonuses, props.month)),
          allTime: scoreOf(own, ownBonuses),
        };
      })
      .sort((a, b) => b.allTime - a.allTime || a.login.localeCompare(b.login)),
  );
  const repos = createMemo(() => {
    const tally = new Map<string, number>();
    for (const event of events()) tally.set(event.repo, (tally.get(event.repo) ?? 0) + 1);
    return [...tally].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  });

  const stats = () => [
    { label: "Members", value: team().members.length },
    { label: `Active in ${monthName(props.month)}`, value: roster().filter((row) => row.month > 0).length },
    { label: "Commits", value: counts().commit },
    { label: "Merged PRs", value: counts().pr_merged },
    { label: "Reviews", value: counts().review },
    { label: "Repositories", value: repos().length },
  ];

  return (
    <article class="profile">
      <a class="profile-back link" href="#/members">
        ‹ All teams
      </a>

      <header class="profile-hero team-hero">
        <div class="profile-id">
          <p class="eyebrow">Team</p>
          <h1>{team().name}</h1>
          <Show when={team().description}>{(text) => <p class="team-description">{text()}</p>}</Show>
          <Show when={leadOf(team())}>
            {(lead) => (
              <p class="team-lead">
                Led by <Member person={personOf(props.data, lead())} size={22} />
              </p>
            )}
          </Show>
          <a class="profile-github" href={team().url} target="_blank" rel="noreferrer">
            Team on GitHub ↗
          </a>
        </div>
        <dl class="profile-scores">
          <TeamScore label="All-time" rows={allTime()} slug={props.slug} />
          <TeamScore label={monthName(props.month)} rows={thisMonth()} slug={props.slug} />
        </dl>
      </header>

      <section class="totals" aria-label="Team totals">
        <For each={stats()}>
          {(stat) => (
            <div class="total">
              <span class="total-value">{fmt(stat.value)}</span>
              <span class="total-label">{stat.label}</span>
            </div>
          )}
        </For>
      </section>

      <div class="profile-columns">
        <div class="profile-stack">
          <History title="Score by month" note="The team's summed score each UTC month." rows={monthlyScores(events(), bonuses(), props.months)} />
          <section class="panel" aria-labelledby="team-members-title">
            <header class="panel-head">
              <h2 id="team-members-title">Members</h2>
              <p>Ordered by all-time score.</p>
            </header>
            <table class="ledger">
              <thead>
                <tr>
                  <th scope="col">Member</th>
                  <th scope="col" class="num">{monthName(props.month)}</th>
                  <th scope="col" class="num">All-time</th>
                </tr>
              </thead>
              <tbody>
                <For each={roster()}>
                  {(row) => (
                    <tr>
                      <td>
                        <Member person={personOf(props.data, row.login)} size={26} />
                        <Show when={leadOf(team()) === row.login}>
                          <span class="team-tag lead">Lead</span>
                        </Show>
                      </td>
                      <td class="num">{fmt(row.month)}</td>
                      <td class="num score">{fmt(row.allTime)}</td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </section>
        </div>

        <div class="profile-stack">
          <Breakdown title="Where the points come from" note="All-time team score by contribution and bonus." breakdown={scoreBreakdown(events(), bonuses())} />
          <section class="panel profile-repos" aria-labelledby="team-repos-title">
            <header class="panel-head">
              <h2 id="team-repos-title">Repositories</h2>
              <p>
                {repos().length > TOP_REPOS ? `Top ${TOP_REPOS} of ${repos().length} by contributions.` : "Where the team's contributions went."}
              </p>
            </header>
            <Show when={repos().length} fallback={<p class="calm">None yet.</p>}>
              <ol class="mini">
                <For each={repos().slice(0, TOP_REPOS)}>
                  {([name, count]) => (
                    <li>
                      <a class="repo-name" href={repoHref(name)}>
                        {name}
                      </a>
                      <span class="mini-value">
                        {fmt(count)}
                        <span class="bar" aria-hidden="true">
                          <span style={{ width: `${(count / repos()[0]![1]) * 100}%` }} />
                        </span>
                      </span>
                    </li>
                  )}
                </For>
              </ol>
            </Show>
          </section>
        </div>
      </div>
    </article>
  );
}

function TeamScore(props: { label: string; rows: TeamStanding[]; slug: string }) {
  const row = () => props.rows.find((r) => r.team.slug === props.slug);
  return (
    <div>
      <dt>{props.label}</dt>
      <dd class="profile-points">
        <strong>{fmt(row()?.score ?? 0)}</strong> pts
      </dd>
      <dd class="profile-rank">{row()?.score ? `#${row()!.rank} of ${props.rows.length} teams` : "No points yet"}</dd>
    </div>
  );
}
