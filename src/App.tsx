import { createMemo, createSignal, Errored, For, Loading, Match, onSettled, Show, Switch } from "solid-js";
import { Backlog } from "./components/Backlog";
import { Crew } from "./components/Crew";
import { Logbook } from "./components/Logbook";
import { Profile } from "./components/Profile";
import { RepoPage, Repos } from "./components/Repos";
import { Standings } from "./components/Standings";
import { TeamPage } from "./components/TeamPage";
import { Wheel } from "./components/Wheel";
import { ago, monthLabel } from "./lib/format";
import { availableMonths } from "./lib/rank";
import type { LeaderboardData } from "./lib/types";

type Tab = "standings" | "activity" | "members" | "repos" | "contribute";
/** Detail pages: they are not tabs and have no period. */
type Page = "member" | "team" | "repo";
const TABS: { id: Tab; label: string }[] = [
  { id: "standings", label: "Standings" },
  { id: "activity", label: "Activity" },
  { id: "members", label: "Members" },
  { id: "repos", label: "Repositories" },
  { id: "contribute", label: "Contribute" },
];
/** What the period header is above, by tab: "Monthly standings", "All-time activity", and so on. */
const PERIOD_SUBJECT: Partial<Record<Tab, string>> = {
  standings: "standings",
  activity: "activity",
  members: "scores",
  repos: "activity",
};
/** The tab highlighted while a detail page is open. */
const PAGE_TAB: Record<Page, Tab> = { member: "members", team: "members", repo: "repos" };

/**
 * Routes look like `#/activity/2026-10`, `#/standings/all`, or `#/standings/2026-10?team=aegis`.
 * Detail pages are `#/member/<login>`, `#/team/<slug>`, and `#/repo/<name>`.
 */
function parseHash(): { tab: Tab | Page; period: string | null; team: string | null; id: string | null } {
  const [path = "", query = ""] = location.hash.split("?");
  const [, tab, period] = path.split("/");
  if ((tab === "member" || tab === "team" || tab === "repo") && period) {
    return { tab, period: null, team: null, id: decodeURIComponent(period) };
  }
  return {
    id: null,
    tab: TABS.some((t) => t.id === tab) ? (tab as Tab) : "standings",
    period: period && /^(all|\d{4}-\d{2})$/.test(period) ? period : null,
    team: new URLSearchParams(query).get("team"),
  };
}

// Production reads the `data` branch, which the Refresh workflow updates every hour.
const DATA_URL = import.meta.env.DEV
  ? `${import.meta.env.BASE_URL}data.json`
  : "https://raw.githubusercontent.com/octacity-org/octacity-leaderboard/data/data.json";

export function App() {
  const data = createMemo(async () => {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`Could not load data.json (${response.status})`);
    return (await response.json()) as LeaderboardData;
  });

  return (
    <Errored
      fallback={(error) => (
        <div class="splash">
          <Wheel turn={0} class="splash-wheel" />
          <p>Could not load data: {String(error())}</p>
        </div>
      )}
    >
      <Loading
        fallback={
          <div class="splash">
            <Wheel turn={0} class="splash-wheel spinning" />
            <p>Loading…</p>
          </div>
        }
      >
        <Main data={data()} />
      </Loading>
    </Errored>
  );
}

function Main(props: { data: LeaderboardData }) {
  const [route, setRoute] = createSignal(parseHash());
  onSettled(() => {
    const sync = () => {
      const next = parseHash();
      // Detail links carry no element id, so the browser would keep the old scroll position.
      if (next.id && (next.id !== route().id || next.tab !== route().tab)) window.scrollTo(0, 0);
      setRoute(next);
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  });

  const months = createMemo(() => availableMonths(props.data.events));
  const periods = createMemo(() => [...months(), "all"]);
  const period = createMemo(() => {
    const requested = route().period;
    return requested && periods().includes(requested) ? requested : months()[0]!;
  });
  const periodIndex = createMemo(() => periods().indexOf(period()));

  // The team filter belongs to the standings table, so it is kept only there.
  const go = (tab: Tab | Page, next = period(), team = route().team) => {
    const query = tab === "standings" && team ? `?team=${encodeURIComponent(team)}` : "";
    location.hash = `#/${tab}/${next}${query}`;
  };
  const step = (delta: number) => {
    const next = periods()[periodIndex() + delta];
    if (next) go(route().tab, next);
  };

  return (
    <div class="page">
      <Wheel turn={-periodIndex()} class="voyage-wheel" />
      <div class="shell">
        <header class="topbar">
          <a class="brand" href="#/standings">
            <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" width="36" height="36" />
            <span>
              <strong>Octacity</strong>
              <em>Leaderboard</em>
            </span>
          </a>
          <nav class="tabs" aria-label="Sections">
            {TABS.map((tab) => (
              <a
                href={`#/${tab.id}/${period()}`}
                class={{ active: route().tab === tab.id || PAGE_TAB[route().tab as Page] === tab.id }}
                aria-current={route().tab === tab.id ? "page" : undefined}
              >
                {tab.label}
              </a>
            ))}
          </nav>
          <p class="updated" title={new Date(props.data.generatedAt).toUTCString()}>
            Updated {ago(props.data.generatedAt)}
          </p>
        </header>

        {/* The backlog lists what is open now and detail pages cover all time, so none has a period. */}
        <Show when={route().tab !== "contribute" && !route().id}>
          <section class="voyage" aria-label="Period">
            <div class="voyage-text">
              <p class="eyebrow">
                {period() === "all" ? "All-time" : "Monthly"} {PERIOD_SUBJECT[route().tab as Tab]}
              </p>
              <h1>{monthLabel(period())}</h1>
              <div class="helm">
                <button type="button" onClick={() => step(-1)} disabled={periodIndex() === 0} aria-label="Newer period">
                  ‹
                </button>
                <select aria-label="Choose a month" onChange={(event) => go(route().tab, event.currentTarget.value)}>
                  <For each={periods()}>
                    {(key) => (
                      <option value={key} selected={key === period()}>
                        {monthLabel(key)}
                      </option>
                    )}
                  </For>
                </select>
                <button
                  type="button"
                  onClick={() => step(1)}
                  disabled={periodIndex() === periods().length - 1}
                  aria-label="Older period"
                >
                  ›
                </button>
              </div>
            </div>
          </section>
        </Show>

        <main>
          <Switch>
            <Match when={route().tab === "standings"}>
              <Standings
                data={props.data}
                period={period()}
                months={months()}
                team={route().team}
                onPeriod={(p) => go("standings", p)}
                onTeam={(team) => go("standings", period(), team)}
              />
            </Match>
            <Match when={route().tab === "activity"}>
              <Logbook data={props.data} period={period()} />
            </Match>
            <Match when={route().tab === "members"}>
              <Crew data={props.data} period={period()} />
            </Match>
            <Match when={route().tab === "repos"}>
              <Repos data={props.data} period={period()} />
            </Match>
            <Match when={route().tab === "contribute"}>
              <Backlog data={props.data} />
            </Match>
            <Match when={route().tab === "member" && route().id}>
              {(login) => <Profile data={props.data} login={login()} month={months()[0]!} months={months()} />}
            </Match>
            <Match when={route().tab === "team" && route().id}>
              {(slug) => <TeamPage data={props.data} slug={slug()} month={months()[0]!} months={months()} />}
            </Match>
            <Match when={route().tab === "repo" && route().id}>
              {(name) => <RepoPage data={props.data} name={name()} months={months()} />}
            </Match>
          </Switch>
        </main>

        <footer class="footer">
          <p>
            Built from public activity across <a href={props.data.org.url}>{props.data.repos.length} repositories</a> of{" "}
            {props.data.org.name}. Refreshed hourly by GitHub Actions; months are counted in UTC.
          </p>
          <p class="motto">Let's build together and carry it forward.</p>
        </footer>
      </div>
    </div>
  );
}
