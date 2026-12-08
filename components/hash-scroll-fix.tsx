"use client";

import { useEffect } from "react";

/**
 * Next.js's <Link href="...#id"> scroll-to-hash sometimes leaves the address
 * bar with a duplicated fragment (e.g. "#contas-cadastradas#contas-cadastradas")
 * when navigating to a hash that already matches the current one — which
 * happens here because more than one drilldown card can point to the same
 * "#contas-cadastradas" target. This collapses the URL back to a single
 * fragment and makes sure the target element is actually scrolled into view.
 */
export function HashScrollFix() {
  useEffect(() => {
    const { hash, pathname, search } = window.location;
    if (!hash) return;

    const id = hash.split("#").filter(Boolean)[0];
    if (!id) return;

    const cleanHash = `#${id}`;
    if (hash !== cleanHash) {
      window.history.replaceState(null, "", `${pathname}${search}${cleanHash}`);
    }

    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, []);

  return null;
}
