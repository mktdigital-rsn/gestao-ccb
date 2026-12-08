"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Viewer from "viewerjs";

type GalleryImage = { src: string; alt: string };

export function ImageGallery({ images = [], children }: { images?: readonly GalleryImage[]; children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (!rootRef.current) return;
    let viewer: Viewer | null = null;
    const initialize = () => {
      if (!rootRef.current || viewer) return;
      const image = rootRef.current.querySelector("img");
      if (!image) return;
      image.loading = "eager";
      image.removeAttribute("loading");
      viewer = new Viewer(image, { toolbar: true, navbar: false, title: false, url: "src", tooltip: true, viewed() { viewer?.zoomTo(1); } });
    };
    initialize();
    const observer = new MutationObserver(initialize);
    observer.observe(rootRef.current, { childList: true, subtree: true });
    return () => { observer.disconnect(); viewer?.destroy(); };
  }, [images.length, pathname, children]);

  return <div ref={rootRef}>{children}</div>;
}
