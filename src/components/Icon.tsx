import type { ReactNode, SVGProps } from "react";

export type IconName = "home" | "quests" | "hero" | "path" | "training" | "plus" | "check" | "chevron" | "close" | "more" | "edit" | "archive" | "restore" | "spark" | "calendar" | "chart" | "journal" | "coin" | "play" | "sliders";

export function Icon({ name, active = false, ...props }: SVGProps<SVGSVGElement> & { name: IconName; active?: boolean }) {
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
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18M8 14h3M8 17h3" /></>,
    chart: <><path d="M3 20V4M3 20h18M6 16l5-5 3 2 6-7" /><path d="M16 6h4v4" /></>,
    journal: <><path d="M6 3h13a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM3 17a3 3 0 0 1 3-3h15M8 8h8M8 11h6" /></>,
    coin: <><circle cx="12" cy="12" r="9" /><path d="M15 8.5c-.7-.8-1.7-1.2-3-1.2-1.8 0-3 .8-3 2s1 1.8 3 2.2 3 1 3 2.3-1.2 2.2-3 2.2c-1.3 0-2.4-.4-3.2-1.3M12 5.7v12.6" /></>,
    play: <><circle cx="12" cy="12" r="9" /><path d="m10 8 5 4-5 4z" /></>,
    sliders: <><path d="M4 6h16M4 12h16M4 18h16" /><circle cx="9" cy="6" r="2" fill="var(--surface)" /><circle cx="16" cy="12" r="2" fill="var(--surface)" /><circle cx="11" cy="18" r="2" fill="var(--surface)" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? "2.3" : "1.7"} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]}</svg>;
}
