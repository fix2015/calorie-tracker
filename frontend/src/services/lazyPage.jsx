import { lazy, useState } from 'react';

/**
 * React.lazy with preload(): once preloaded, the page renders at once instead of showing the Suspense
 * fallback first. Needed for prerendered pages, where a spinner would replace HTML that is already visible.
 */
export function lazyPage(load) {
  let Loaded = null;
  const preload = () => load().then((mod) => {
    Loaded = mod.default;
    return mod;
  });
  const Lazy = lazy(preload);
  function Page(props) {
    const [Component] = useState(() => Loaded || Lazy);
    return <Component {...props} />;
  }
  Page.preload = preload;
  return Page;
}
