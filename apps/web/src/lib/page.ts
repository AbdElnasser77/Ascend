import { createElement, lazy, type ComponentType } from "react";

/**
 * A page in its own chunk that can be fetched ahead of time.
 * Once the chunk has arrived the page renders straight away, with no loader in between;
 * React.lazy alone would still suspend for a moment on first render.
 */
export function page<P extends object>(load: () => Promise<ComponentType<P>>) {
  let loaded: ComponentType<P> | null = null;
  let pending: Promise<ComponentType<P>> | null = null;
  const preload = () =>
    (pending ??= load().then(
      (c) => (loaded = c),
      (err) => {
        pending = null; // a failed download can be tried again
        throw err;
      },
    ));
  const Lazy = lazy(() => preload().then((c) => ({ default: c })));
  function Page(props: P) {
    return createElement((loaded ?? Lazy) as ComponentType<P>, props);
  }
  return { Page, preload };
}
