"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { useSlidingHighlight } from "./motion";
// The desktop sidebar's navigation styles live here too, so every screen loads it.
import "./phone.css";

// A phone held sideways is wider than 760px, so short touch screens count too.
const PHONE_QUERY = "(max-width: 760px), (max-height: 500px) and (pointer: coarse)";

export function useIsPhone() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(PHONE_QUERY);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
}

export const icons = {
  menu: <path d="M3 5h18M3 12h18M3 19h18" />,
  home: <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z" />,
  leads: <><circle cx="9" cy="8" r="4" /><path d="M2 20c0-4 3-6 7-6s7 2 7 6M17 5a4 4 0 0 1 0 7M19 15c2 1 3 3 3 5" /></>,
  phone: <path d="M6 3h3l2 5-2.5 1.5a12 12 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z" />,
  calendar: <><rect x="4" y="5" width="16" height="16" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /></>,
  orders: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" />,
  right: <path d="M9 5l7 7-7 7" />,
  left: <path d="M15 5l-7 7 7 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  Leaderboard: <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" />,
  Operations: <><path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4" /><circle cx="16" cy="6" r="2" /><circle cx="8" cy="12" r="2" /><circle cx="14" cy="18" r="2" /></>,
  Team: <><rect x="3" y="4" width="8" height="7" rx="1" /><rect x="13" y="4" width="8" height="7" rx="1" /><rect x="8" y="14" width="8" height="7" rx="1" /></>,
  Compensation: <><rect x="3" y="6" width="18" height="13" rx="2" /><circle cx="12" cy="12.5" r="2.5" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .7-1 1.7M12 17v.01" /></>,
  out: <path d="M14 4H6v16h8M10 12h10M17 8l4 4-4 4" />,
  bell: <><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  check: <path d="M5 12l5 5 9-10" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>,
  download: <path d="M12 4v12M6 11l6 6 6-6M5 20h14" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  Bridge: <path d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5" />,
  pin: <path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7" />,
  send: <path d="M4 12l16-8-6 16-2-7z" />,
};

export function Icon({ name, size = 24 }: { name: keyof typeof icons; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>;
}

const groups = [
  { label: "", tabs: ["Dashboard", "Bridge"] },
  { label: "Sales", tabs: ["Leads", "Dialer", "Calendar"] },
  { label: "Fulfillment", tabs: ["Orders", "Operations"] },
  { label: "Performance", tabs: ["Leaderboard", "Team", "Compensation"] },
];
export const appNav = groups.flatMap((group) => group.tabs);
const tabIcons: Record<string, keyof typeof icons> = {
  Dashboard: "home", Bridge: "Bridge", Leads: "leads", Dialer: "phone", Calendar: "calendar", Orders: "orders",
  Operations: "Operations", Leaderboard: "Leaderboard", Team: "Team", Compensation: "Compensation",
};

export function Navigation({ items, active, go, badges = {} }: { items: string[]; active: string; go: (tab: string) => void; badges?: Record<string, number> }) {
  const pill = useRef<HTMLSpanElement>(null);
  // The highlight moves on click, before the next page has finished opening.
  const [picked, setPicked] = useState<{ tab: string; from: string } | null>(null);
  const current = picked && picked.from === active ? picked.tab : active;
  useSlidingHighlight(pill, current, "button.active");
  return <nav className="workspace-nav" aria-label="Workspace">
    <span className="nav-pill" ref={pill} aria-hidden="true" />
    {groups.map(({ label, tabs }) => {
      const visible = tabs.filter((tab) => items.includes(tab));
      return visible.length > 0 && <div key={label}>
        {label && <div className="nav-label">{label}</div>}
        {visible.map((tab) => <button type="button" key={tab} onClick={() => { setPicked({ tab, from: active }); go(tab); }}
          className={current === tab ? "active" : ""} aria-current={active === tab ? "page" : undefined}>
          <Icon name={tabIcons[tab]} size={18} />{tab}
          {badges[tab] > 0 && <b className="nav-badge" aria-label={`${badges[tab]} unread`}>{badges[tab] > 99 ? "99+" : badges[tab]}</b>}
        </button>)}
      </div>;
    })}
  </nav>;
}

const paths: Record<string, string> = {
  Dashboard: "/", Bridge: "/bridge", Leads: "/leads", Dialer: "/dialer", Calendar: "/calendar", Orders: "/orders",
  Operations: "/operations", Leaderboard: "/leaderboard", Team: "/team", Compensation: "/compensation",
};
/** Each page has its own address, so it loads only its own code and the back button works. */
export const pathFor = (tab: string) => paths[tab] ?? "/";
/** The page at an address, or "" for an address that isn't a page. */
export const tabFor = (path: string) => {
  const clean = path.length > 1 ? path.replace(/\/+$/, "") : path;
  return Object.keys(paths).find((tab) => paths[tab] === clean) ?? "";
};
