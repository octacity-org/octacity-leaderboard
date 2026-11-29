import { createSignal, Show } from "solid-js";

/** A page index that goes back to the first page whenever `key` changes, such as when another profile opens. */
export function createPage(key: () => string) {
  const [state, setState] = createSignal({ key: "", page: 0 });
  const page = () => (state().key === key() ? state().page : 0);
  return [page, (next: number) => setState({ key: key(), page: next })] as const;
}

/** Previous and next buttons under a paged list; hidden when everything fits on one page. */
export function Pager(props: { page: number; pages: number; onPage: (page: number) => void; label: string }) {
  const go = (event: MouseEvent, page: number) => {
    props.onPage(page);
    // Keep the start of the list in view, below the sticky top bar.
    const section = (event.currentTarget as HTMLElement).closest("section");
    const top = section?.getBoundingClientRect().top ?? 0;
    if (top < 0) window.scrollBy(0, top - 80);
  };
  return (
    <Show when={props.pages > 1}>
      <nav class="helm pager" aria-label={props.label}>
        <button type="button" onClick={(event) => go(event, props.page - 1)} disabled={props.page === 0} aria-label="Previous page">
          ‹
        </button>
        <span>
          Page {props.page + 1} of {props.pages}
        </span>
        <button
          type="button"
          onClick={(event) => go(event, props.page + 1)}
          disabled={props.page === props.pages - 1}
          aria-label="Next page"
        >
          ›
        </button>
      </nav>
    </Show>
  );
}
