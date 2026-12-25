import { useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Shrinks its content until it fits the box. The CSS font-size multiplies by
 * --fit. A fitted box needs a little bottom padding: descenders reach past the
 * line box and would otherwise count as overflow at every size.
 */
export function Fit({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = ref.current!;
    const fits = (scale: number) => {
      box.style.setProperty("--fit", String(scale));
      return box.scrollHeight <= box.clientHeight + 1 && box.scrollWidth <= box.clientWidth + 1;
    };
    const run = () => {
      if (fits(1)) return;
      let low = 0.2;
      let high = 1;
      for (let i = 0; i < 8; i++) {
        const middle = (low + high) / 2;
        if (fits(middle)) low = middle;
        else high = middle;
      }
      fits(low);
    };
    run();
    const observer = new ResizeObserver(run);
    observer.observe(box);
    // Text measured with a fallback face is the wrong width.
    void document.fonts.ready.then(run);
    document.fonts.addEventListener("loadingdone", run);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", run);
    };
  });

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
