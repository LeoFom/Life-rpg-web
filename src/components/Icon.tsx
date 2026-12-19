import type { ReactNode, SVGProps } from "react";

export type IconName = "home" | "quests" | "hero" | "path" | "training" | "plus" | "check" | "chevron" | "close" | "more" | "edit" | "archive" | "restore" | "spark";

export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  const paths: Record<IconName, ReactNode> = {
    home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></>,
    quests: <><path d="M10 6h11M10 12h11M10 18h11" /><path d="m3 6 1.5 1.5L7 4M3 12l1.5 1.5L7 10M3 18l1.5 1.5L7 16" /></>,
    hero: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    path: <><path d="m2 20 6.5-10 3.5 5 2.5-4L22 20z" /><path d="m11 8 2-4 2 4" /></>,
    training: <><path d="M3 9v6m3-8v10m12-10v10m3-8v6M6 12h12" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    check: <><path d="m4 12 5 5L20 6" /></>,
    chevron: <><path d="m9 18 6-6-6-6" /></>,
    close: <><path d="M5 5l14 14M19 5 5 19" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    edit: <><path d="M4 20h4l11-11-4-4L4 16zM13 7l4 4" /></>,
    archive: <><rect x="3" y="4" width="18" height="4" rx="1" /><path d="M5 8v12h14V8M10 12h4" /></>,
    restore: <><path d="M4 11a8 8 0 1 1 2 7M4 17v-6h6" /><path d="M12 7v5l4 2" /></>,
    spark: <><path d="m12 2 2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]}</svg>;
}
