"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent, ReactNode } from "react";
import { DAILY_DIAL_TARGET, addDays, mobileLines, mobilePlans, mobileRepPay, clock, dayKey, formatMoney as money, fromKey, orderProfit, orderStatuses, orderWeek, overrideRate, ownerWifiPay, repPayGrid, sellerPayout, shortDay, stackPayout, teamCompensation, teamLeaders, todayKey, weekLabel, weekStart } from "./rules";
import type { MobileSale, Order } from "./rules";
import { elevatedLabel } from "./elevated";
import "./phone.css";

type Lead = { name: string; place: string; phone: string; address: string; pack: string; score: number; status: string };
type Team = { id: string; name: string; reps: string[] };
type Appointment = { leadIndex: number; date: string; time: string };
type CalendarMode = "appointments" | "installs";
/** A Verizon Mobile sale carries `mobile`; a fiber sale leaves it out. */
export type NewSale = { leadIndex: number; packageName: string; wifi: boolean; security: boolean; installDate: string; orderNumber: string; mobile?: MobileSale };

type PhoneProps = {
  tab: string;
  setTab: (tab: string) => void;
  nav: string[];
  accountName: string;
  assignedRole: string;
  leads: Lead[];
  assignments: Record<string, number[]>;
  called: number[];
  outcomes: Record<number, string>;
  dials: number;
  startCall: (leadIndex: number) => void;
  logOutcome: (leadIndex: number, outcome: string) => void;
  appointments: Appointment[];
  bookAppointment: (appointment: Appointment) => void;
  orders: Order[];
  submitSale: (sale: NewSale) => string;
  calendarMode: CalendarMode;
  setCalendarMode: (mode: CalendarMode) => void;
  teams: Team[];
  /** Saves renamed teams and moved reps (owner only). */
  setTeams: (teams: Team[]) => void;
  /** Moves an order to another status (owner only). */
  updateStatus: (id: string, status: Order["status"]) => void;
  assignRep: string;
  setAssignRep: (rep: string) => void;
  assignCount: number;
  setAssignCount: (count: number) => void;
  assignLeads: () => void;
  show: (message: string) => void;
  notice: string;
  signOut: () => void;
  /** The computer version of a screen that has no phone design yet. */
  fallback: () => ReactNode;
};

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

const icons = {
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
};

function Icon({ name, size = 24 }: { name: keyof typeof icons; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>;
}

const groups = [
  { label: "", tabs: ["Dashboard"] },
  { label: "Sales", tabs: ["Leads", "Dialer", "Calendar"] },
  { label: "Fulfillment", tabs: ["Orders", "Operations"] },
  { label: "Performance", tabs: ["Leaderboard", "Team", "Compensation"] },
];
export const appNav = groups.flatMap((group) => group.tabs);
const tabIcons: Record<string, keyof typeof icons> = {
  Dashboard: "home", Leads: "leads", Dialer: "phone", Calendar: "calendar", Orders: "orders",
  Operations: "Operations", Leaderboard: "Leaderboard", Team: "Team", Compensation: "Compensation",
};

export function Navigation({ items, active, go }: { items: string[]; active: string; go: (tab: string) => void }) {
  return <nav className="workspace-nav" aria-label="Workspace">
    {groups.map(({ label, tabs }) => {
      const visible = tabs.filter((tab) => items.includes(tab));
      return visible.length > 0 && <div key={label}>
        {label && <div className="nav-label">{label}</div>}
        {visible.map((tab) => <button type="button" key={tab} onClick={() => go(tab)}
          className={active === tab ? "active" : ""} aria-current={active === tab ? "page" : undefined}>
          <Icon name={tabIcons[tab]} size={18} />{tab}
        </button>)}
      </div>;
    })}
  </nav>;
}

const tones: Record<string, string> = { Ready: "green", Interested: "green", Installed: "green", New: "blue", Booked: "blue", "Pending Install": "blue", "Deposit received": "blue", "Follow up": "amber", "Proposal sent": "amber", "No answer": "amber", "Missed Installation": "amber", Canceled: "red" };

function Chip({ text, tone }: { text: string; tone?: string }) {
  return <span className={`ph-chip ${tone ?? tones[text] ?? "grey"}`}>{text}</span>;
}

function Segment<T extends string>({ label, options, value, onPick }: { label: string; options: { value: T; text: string }[]; value: T; onPick: (value: T) => void }) {
  return <div className="ph-segment" role="group" aria-label={label}>{options.map((option) => <button type="button" key={option.value} aria-pressed={option.value === value} onClick={() => onPick(option.value)}>{option.text}</button>)}</div>;
}

const firstName = (name: string) => name.split(" ")[0];
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const orderDetail = (order: Order) => order.mobile
  ? `${order.packageName} · ${order.mobile.plan}${order.mobile.protectLines ? ` + Mobile Protect ×${order.mobile.protectLines}` : ""}`
  : `${order.packageName}${order.wifi ? " + Whole Home Wi-Fi" : ""}${order.security ? " + Wi-Fi Security" : ""}`;

const orderStatus = (order: Order, today: string) => {
  if (order.status === "Installed") return `Installed ${shortDay(order.installDate)}`;
  if (order.status === "Pending Install" && order.installDate) return `Pending Install · ${order.installDate === today ? "Today" : shortDay(order.installDate)}`;
  return order.status;
};

export function PhoneApp(props: PhoneProps) {
  const { tab, setTab, accountName, assignedRole, leads, called, outcomes, dials } = props;
  const isOwner = assignedRole === "Owner";
  const today = todayKey();
  const thisWeek = weekStart(today);

  const [overlay, setOverlay] = useState<"sale" | null>(null);
  const [week, setWeek] = useState(thisWeek);
  const [chosenLead, setChosenLead] = useState<number | null>(null);
  const [step, setStep] = useState<"ready" | "after" | "book">("ready");
  const [saved, setSaved] = useState("");
  const [teamSetup, setTeamSetup] = useState(false);
  // Screens reached from the menu or a list rather than the bottom bar.
  const [page, setPage] = useState<"updates" | "pay" | "help" | null>(null);
  const [leadView, setLeadView] = useState<number | null>(null);
  // When this person last cleared their updates, so the bell only counts newer ones.
  const seenKey = `agent-dial-updates-seen:${accountName}`;
  const [seen, setSeen] = useState(() => Number(window.localStorage.getItem(seenKey)) || 0);

  useEffect(() => { window.scrollTo(0, 0); }, [tab, overlay, step, teamSetup, page, leadView]);

  const statusOf = (index: number) => outcomes[index] ?? (called.includes(index) ? "Called" : leads[index].status);
  const isDone = (index: number) => called.includes(index) || ["Booked", "Installed"].includes(statusOf(index));
  const myLeads = isOwner ? leads.map((_, index) => index) : props.assignments[accountName] ?? [];
  // Reps and team leaders only see their own orders and appointments.
  const orders = isOwner ? props.orders : props.orders.filter((order) => order.rep === accountName);
  const appointments = isOwner ? props.appointments : props.appointments.filter((item) => myLeads.includes(item.leadIndex));
  const toCall = myLeads.filter((index) => !isDone(index));
  const unassigned = leads.length - new Set(Object.values(props.assignments).flat()).size;
  const currentLead = chosenLead ?? toCall[0] ?? null;

  const live = orders.filter((order) => order.status !== "Canceled");
  const ordersIn = (start: string) => orders.filter((order) => orderWeek(order) === start);
  const payIn = (start: string) => ordersIn(start).filter((order) => live.includes(order)).reduce((sum, order) => sum + sellerPayout(order), 0);
  const profitIn = (start: string) => ordersIn(start).filter((order) => live.includes(order)).reduce((sum, order) => sum + orderProfit(order), 0);

  const go = (next: string) => { setOverlay(null); setTeamSetup(false); setPage(null); setLeadView(null); setTab(next); };
  const openPage = (next: "updates" | "pay" | "help") => { setOverlay(null); setTeamSetup(false); setLeadView(null); setPage(next); };

  // Updates: what happened to the orders this person can see in the last two weeks.
  const nowMs = new Date().getTime();
  const updates = orders.map((order) => {
    const at = order.statusChangedAt ?? order.submittedAt;
    const pay = money(sellerPayout(order));
    const open = () => { setWeek(orderWeek(order)); go(isOwner ? "Operations" : "Orders"); };
    const base = { key: order.id, at, open };
    if (order.status === "Installed") return { ...base, tone: "green", icon: "check" as const, title: `${order.customer} is installed`, detail: isOwner ? `${order.rep} earns ${pay}` : `${pay} counts toward your pay` };
    if (order.status === "Canceled") return { ...base, tone: "red", icon: "close" as const, title: `${order.customer} was canceled`, detail: "Not counted in pay" };
    if (order.status === "Missed Installation") return { ...base, tone: "amber", icon: "clock" as const, title: `${order.customer} missed the install`, detail: isOwner ? "Set a new status in Operations" : "Not counted in pay unless it installs" };
    return { ...base, tone: "blue", icon: "orders" as const, title: isOwner ? `${order.rep} sold ${order.customer}` : `Order sent for ${order.customer}`, detail: `${orderDetail(order)}${order.installDate ? `, install ${shortDay(order.installDate)}` : ""}` };
  }).filter((item) => item.at > nowMs - 14 * 86_400_000).sort((a, b) => b.at - a.at).slice(0, 20);
  const unread = updates.filter((item) => item.at > seen).length;
  const markRead = () => { setSeen(nowMs); window.localStorage.setItem(seenKey, String(nowMs)); };
  const openDialer = (index: number | null = null) => { setChosenLead(index); setStep("ready"); setSaved(""); go("Dialer"); };
  const nextLead = () => {
    const others = toCall.filter((index) => index !== currentLead);
    const position = currentLead === null ? -1 : myLeads.indexOf(currentLead);
    return others.find((index) => myLeads.indexOf(index) > position) ?? others[0] ?? null;
  };
  const finishLead = (outcome: string, message: string) => {
    if (currentLead === null) return;
    props.logOutcome(currentLead, outcome);
    setChosenLead(nextLead());
    setStep("ready");
    setSaved(message);
  };

  const drawer = useRef<HTMLDialogElement>(null);
  const team = props.teams.find((item) => item.reps.includes(accountName));
  const menuButton = <>
    <button type="button" className="ph-avatar" aria-label="Open menu" aria-haspopup="dialog"
      onClick={() => drawer.current?.showModal()}><Icon name="menu" /></button>
    <dialog className="ph-drawer" ref={drawer} aria-label="Navigation menu" onClick={(event) => {
      if (event.clientX > event.currentTarget.getBoundingClientRect().right) drawer.current?.close();
    }}>
      <div className="ph-brand">
        <div><strong>{accountName}</strong><p>{assignedRole}{team && ` · ${team.name}`}</p></div>
        <button type="button" className="ph-round" aria-label="Close menu" onClick={() => drawer.current?.close()}><Icon name="close" /></button>
      </div>
      <Navigation items={props.nav} active={tab} go={(next) => {
        drawer.current?.close();
        if (next === "Dialer" && tab !== next) openDialer();
        else go(next);
      }} />
      <div className="ph-menu">
        <button type="button" onClick={() => { drawer.current?.close(); openPage("updates"); }}><Icon name="bell" />{unread ? `Updates (${unread} new)` : "Updates"}</button>
        {!props.nav.includes("Compensation") && <button type="button" onClick={() => { drawer.current?.close(); openPage("pay"); }}><Icon name="Compensation" />My pay</button>}
        <button type="button" onClick={() => { drawer.current?.close(); openPage("help"); }}><Icon name="help" />Help center</button>
        <button type="button" onClick={props.signOut}><Icon name="out" />Sign out</button>
      </div>
    </dialog>
  </>;
  const heading = (title: string, detail: string) => <header className="ph-head"><div><h1>{title}</h1><p>{detail}</p></div>{menuButton}</header>;
  const bell = <button type="button" className="ph-round ph-bell" aria-label={unread ? `Updates, ${unread} new` : "Updates"} onClick={() => openPage("updates")}><Icon name="bell" size={22} />{unread > 0 && <b aria-hidden="true">{unread > 9 ? "9+" : unread}</b>}</button>;
  const brandRow = (button: ReactNode) => <div className="ph-brand"><span className="ph-mark" role="img" aria-label="AGENT" /><div className="ph-actions">{bell}{button}</div></div>;
  const backHead = (label: string, onBack: () => void, right?: ReactNode) => <header className="ph-head ph-back"><button type="button" className="ph-round" aria-label={label} onClick={onBack}><Icon name="left" size={22} /></button><div className="ph-actions">{right}{menuButton}</div></header>;

  const tabButton = (text: string, icon: keyof typeof icons, target: string) => {
    const active = overlay === null && page === null && tab === target;
    return <button type="button" aria-current={active ? "page" : undefined} onClick={() => go(target)}><Icon name={icon} />{text}</button>;
  };
  const tabBar = <nav className="ph-tabs" aria-label="Main">{tabButton("Today", "home", "Dashboard")}{tabButton("Leads", "leads", "Leads")}<button type="button" className="ph-dial" aria-label="Open dialer" onClick={() => openDialer()}><Icon name="phone" size={27} /></button>{tabButton("Calendar", "calendar", "Calendar")}{tabButton("Orders", "orders", "Orders")}</nav>;
  const toast = <div className="ph-toast" role="status">{props.notice && <span>{props.notice}</span>}</div>;
  const screen = (content: ReactNode) => <div className="ph"><main className="ph-main">{content}</main>{toast}{tabBar}</div>;

  const weekPicker = <div className="ph-week"><button type="button" aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))}><Icon name="left" size={20} /></button><strong aria-live="polite">{weekLabel(week)}</strong><button type="button" aria-label="Next week" onClick={() => setWeek(addDays(week, 7))}><Icon name="right" size={20} /></button></div>;

  if (overlay === "sale") {
    const choices = [...new Set([...(currentLead === null ? [] : [currentLead]), ...called.filter((index) => myLeads.includes(index)), ...myLeads])];
    return <SaleForm leads={leads} choices={choices} accountName={accountName} isOwner={isOwner} onClose={() => setOverlay(null)} onSubmit={(sale) => {
      const problem = props.submitSale(sale);
      if (problem) return problem;
      setWeek(thisWeek);
      setChosenLead(null);
      setStep("ready");
      go("Orders");
      return "";
    }} />;
  }

  if (tab === "Dialer") {
    const lead = currentLead === null ? null : leads[currentLead];
    const [street, ...city] = (lead?.address ?? "").split(", ");
    return <div className="ph ph-dark"><main className="ph-main">
      <header className="ph-call-head"><button type="button" className="ph-round" aria-label="Close dialer" onClick={() => go("Dashboard")}><Icon name="close" size={22} /></button><div><p><span>{dials} of {DAILY_DIAL_TARGET} dials</span><span>{toCall.length} left to call</span></p><div className="ph-track" aria-hidden="true"><i style={{ width: `${Math.min(100, dials / DAILY_DIAL_TARGET * 100)}%` }} /></div></div>{menuButton}</header>
      {lead === null || currentLead === null ? <section className="ph-call-empty"><h1>{myLeads.length ? "You’ve called everyone" : "No leads yet"}</h1><p>{myLeads.length ? "Your list is done for now." : "Your owner hasn’t assigned you any leads."}</p><p className="ph-saved" aria-live="polite">{saved}</p><button type="button" className="ph-button" onClick={() => go("Dashboard")}>Back to Today</button></section>
      : step === "ready" ? <section className="ph-call">
        <div className="ph-who"><h1>{lead.name}</h1><p>Homeowner, asked for a quote</p></div>
        <dl><div><dt>Phone</dt><dd className="ph-number">{lead.phone}</dd></div><div><dt>Address</dt><dd>{street}<br />{city.join(", ")}</dd></div><div><dt>Lead score</dt><dd>{lead.score}, from {lead.pack}</dd></div></dl>
        <p className="ph-saved" aria-live="polite">{saved}</p>
        <div className="ph-call-actions"><button type="button" className="ph-button ph-call-button" onClick={() => { props.startCall(currentLead); setChosenLead(currentLead); setSaved(""); setStep("after"); }}><Icon name="phone" size={26} />Call {firstName(lead.name)}</button><button type="button" className="ph-button ph-skip" onClick={() => { const next = nextLead(); setSaved(next === null ? "This is the last lead on your list" : `${lead.name} skipped`); if (next !== null) setChosenLead(next); }}>Skip for now</button></div>
      </section>
      : <section className="ph-after">
        <div className="ph-who"><h2>{lead.name}</h2><p>Called {lead.phone}</p><button type="button" className="ph-link" onClick={() => setStep("ready")}>Back to lead</button></div>
        {step === "after" ? <div className="ph-sheet"><h1>How did it go with {firstName(lead.name)}?</h1><button type="button" className="ph-button ph-sold" onClick={() => setOverlay("sale")}>Closed the sale</button><button type="button" className="ph-outcome" onClick={() => setStep("book")}>Booked appointment<Icon name="right" size={20} /></button>{["Interested", "No answer", "Not qualified"].map((outcome) => <button type="button" className="ph-outcome" key={outcome} onClick={() => finishLead(outcome, `${lead.name} saved as ${outcome.toLowerCase()}`)}>{outcome}<Icon name="right" size={20} /></button>)}</div>
        : <BookForm name={firstName(lead.name)} onBack={() => setStep("after")} onBook={(date, time) => { props.bookAppointment({ leadIndex: currentLead, date, time }); finishLead("Booked", `${lead.name} booked for ${shortDay(date)}, ${clock(time)}`); }} />}
      </section>}
    </main></div>;
  }

  if (page === "updates") {
    const visitsToday = appointments.filter((item) => item.date === today).sort((a, b) => a.time.localeCompare(b.time));
    const hit = !isOwner && dials >= DAILY_DIAL_TARGET;
    const row = (key: string, tone: string, icon: keyof typeof icons, title: string, detail: string, open: () => void, fresh = false) =>
      <button type="button" key={key} onClick={open} className={fresh ? "ph-fresh" : ""}><i className={`ph-dot ${tone}`} aria-hidden="true"><Icon name={icon} size={20} /></i><span><strong>{title}</strong><small>{detail}</small></span>{fresh && <em className="ph-hide">New</em>}</button>;
    const when = (at: number) => { const date = new Date(at); return dayKey(date) === today ? date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : shortDay(dayKey(date)); };
    return screen(<>
      <header className="ph-head"><div><h1>Updates</h1><p>{unread ? `${unread} new` : "You’re all caught up"}</p></div><div className="ph-actions">{unread > 0 && <button type="button" className="ph-text" onClick={markRead}>Mark all read</button>}{menuButton}</div></header>
      {(visitsToday.length > 0 || hit) && <section className="ph-group"><h2>Today</h2><div className="ph-card ph-rows">
        {hit && row("dials", "blue", "target", `You hit ${DAILY_DIAL_TARGET} dials`, `${dials} dials so far today`, () => go("Dashboard"))}
        {visitsToday.map((item) => row(`${item.leadIndex}-${item.time}`, "amber", "clock", `Appointment with ${leads[item.leadIndex]?.name ?? "a lead"}`, `${clock(item.time)} today`, () => { props.setCalendarMode("appointments"); go("Calendar"); }))}
      </div></section>}
      <section className="ph-group"><h2>Orders</h2>{updates.length
        ? <div className="ph-card ph-rows">{updates.map((item) => row(item.key, item.tone, item.icon, item.title, `${item.detail}. ${when(item.at)}`, item.open, item.at > seen))}</div>
        : <p className="ph-none ph-left">{isOwner ? "When reps submit or install orders, you’ll see it here." : "When you submit a sale or one installs, you’ll see it here."}</p>}</section>
    </>);
  }

  if (page === "help") return screen(<HelpScreen heading={heading("Help", "Answers to common questions")} isOwner={isOwner} leader={team?.reps.find((rep) => teamLeaders.includes(rep) && rep !== accountName)} />);

  // My pay for reps, and Compensation for team leaders.
  if (page === "pay" || (tab === "Compensation" && !isOwner)) {
    const rows = ordersIn(week);
    const sumOf = (status: Order["status"]) => rows.filter((order) => order.status === status).reduce((sum, order) => sum + sellerPayout(order), 0);
    const installed = sumOf("Installed");
    const waiting = sumOf("Pending Install");
    const total = installed + waiting;
    const isLeader = teamLeaders.includes(accountName);
    const teamWeek = team ? props.orders.filter((order) => team.reps.includes(order.rep) && orderWeek(order) === week) : [];
    const override = team && isLeader ? teamCompensation(team.reps, accountName, teamWeek) : null;
    const rate = (label: string, amount: number) => <div key={label}><span>{label}</span><strong>{money(amount)}</strong></div>;
    return screen(<>
      {heading(page === "pay" ? "My pay" : "Compensation", week === thisWeek ? "This week" : weekLabel(week))}{weekPicker}
      <section className="ph-hero ph-gap">
        <span>{week === thisWeek ? "Pay from this week’s orders" : "Pay from that week’s orders"}</span>
        <strong>{money(total)}</strong>
        {total > 0 ? <>
          <div className="ph-split" role="img" aria-label={`${money(installed)} installed, ${money(waiting)} waiting on install`}>{installed > 0 && <i className="done" style={{ flexGrow: installed }} />}{waiting > 0 && <i style={{ flexGrow: waiting }} />}</div>
          <p className="ph-key"><span><i className="done" aria-hidden="true" />{money(installed)} installed</span><span><i aria-hidden="true" />{money(waiting)} waiting on install</span></p>
        </> : <span>{rows.length ? "None of these orders pay yet." : "Submit a sale and your pay shows up here."}</span>}
      </section>
      {override && <section className="ph-group"><h2>Your team override</h2><div className="ph-card ph-rows"><div><span><strong>{plural(override.installs - override.leaderInstalls, "install")} by your team</strong><small>{money(overrideRate)} for each one. Your own installs don’t count.</small></span><b>{money(override.overrideTotal)}</b></div></div></section>}
      <section className="ph-group"><h2>Orders</h2>{rows.length
        ? <div className="ph-card ph-rows">{rows.map((order) => <button type="button" key={order.id} onClick={() => go("Orders")}><span><strong>{order.customer}</strong><small>{orderDetail(order)}. {orderStatus(order, today)}</small></span><b>{money(sellerPayout(order))}</b></button>)}</div>
        : <p className="ph-none ph-left">{week === thisWeek ? "No orders this week yet." : "No orders that week."}</p>}</section>
      <section className="ph-group"><h2>What you earn per sale</h2>
        <div className="ph-rates">{isLeader ? rate("Any fiber sale", sellerPayout({ packageName: "1 Gig", wifi: false, rep: accountName })) : Object.entries(repPayGrid).map(([name, amount]) => rate(`Fiber ${name}`, amount))}{rate("Verizon new line", mobileRepPay.new)}{rate("Verizon, own phone", mobileRepPay.byod)}</div>
        <p className="ph-small">Whole Home Wi-Fi doesn’t change your pay. Canceled orders and missed installs pay $0.</p>
      </section>
    </>);
  }

  if (leadView !== null && leads[leadView]) {
    const lead = leads[leadView];
    const visits = appointments.filter((item) => item.leadIndex === leadView);
    const sales = orders.filter((order) => order.leadIndex === leadView);
    const status = statusOf(leadView);
    const tried = called.includes(leadView) || leadView in outcomes;
    return screen(<>
      {backHead("Back to leads", () => setLeadView(null), <Chip text={status} />)}
      <div className="ph-title"><h1>{lead.name}</h1><p>{lead.place}</p></div>
      <section className="ph-hero ph-gap"><span>Phone</span><b className="ph-phone">{lead.phone}</b><button type="button" className="ph-button" onClick={() => openDialer(leadView)}><Icon name="phone" size={22} />Call {firstName(lead.name)}</button></section>
      <section className="ph-group"><h2>About this lead</h2><div className="ph-card ph-rows">
        <div><span><strong>Address</strong><small>{lead.address}</small></span></div>
        <div><span><strong>From {lead.pack}</strong><small>Lead score {lead.score}</small></span></div>
      </div></section>
      <section className="ph-group"><h2>History</h2><div className="ph-card ph-rows">
        {sales.map((order) => <button type="button" key={order.id} onClick={() => { setWeek(orderWeek(order)); go("Orders"); }}><span><strong>Sold {order.packageName}</strong><small>{orderStatus(order, today)}, order {order.id}</small></span><Icon name="right" size={20} /></button>)}
        {visits.map((item) => <button type="button" key={`${item.date}-${item.time}`} onClick={() => { props.setCalendarMode("appointments"); go("Calendar"); }}><span><strong>Appointment</strong><small>{shortDay(item.date)}, {clock(item.time)}</small></span><Icon name="right" size={20} /></button>)}
        {tried && !sales.length && <div><span><strong>Last result</strong><small>{status}</small></span></div>}
        {!tried && !sales.length && !visits.length && <p>Not called yet.</p>}
      </div></section>
    </>);
  }

  if (teamSetup && isOwner) {
    const people = [...new Set([...props.teams.flatMap((item) => item.reps), ...Object.keys(props.assignments)])];
    return screen(<TeamSetup head={<>{backHead("Back", () => setTeamSetup(false))}<div className="ph-title"><h1>Team setup</h1><p>Rename a team or move a rep to another team.</p></div></>} teams={props.teams} people={people}
      onSave={(next) => { props.setTeams(next); setTeamSetup(false); props.show("Teams saved"); }} />);
  }

  if (tab === "Operations") {
    const downloadPayroll = () => {
      const rows = ordersIn(thisWeek);
      // Quote every cell, and keep spreadsheet apps from reading a name as a formula.
      const cell = (value: string | number) => { const text = String(value); return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`; };
      const lines = [["Rep", "Customer", "Order", "Package", "Status", "Submitted", "Rep pay", "AGENT gets"], ...rows.map((order) => [order.rep, order.customer, order.id, order.packageName, order.status, dayKey(new Date(order.submittedAt)), sellerPayout(order), stackPayout(order)])];
      const url = URL.createObjectURL(new Blob([lines.map((line) => line.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
      const link = document.createElement("a");
      link.href = url; link.download = `agent-payroll-${thisWeek}.csv`; link.click();
      URL.revokeObjectURL(url);
      props.show(rows.length ? `Payroll for ${weekLabel(thisWeek)} downloaded` : "No orders this week, so the payroll file is empty");
    };
    return screen(<OperationsScreen heading={heading("Operations", isOwner ? "Move orders along as installs happen" : "Where your orders stand")} orders={orders} isOwner={isOwner} today={today}
      onStatus={(id, status) => { props.updateStatus(id, status); props.show(`${id} moved to ${status}`); }} onPayroll={downloadPayroll} />);
  }

  if (tab === "Team" && isOwner) return screen(<TeamsScreen heading={<>{heading("Teams", week === thisWeek ? "This week" : weekLabel(week))}{weekPicker}</>} teams={props.teams} orders={ordersIn(week)} onSetup={() => setTeamSetup(true)} />);

  if (tab === "Compensation" && isOwner) {
    const rows = ordersIn(week);
    const stack = rows.reduce((sum, order) => sum + stackPayout(order), 0);
    const wifi = rows.filter((order) => order.wifi && stackPayout(order) > 0).length;
    const sellers = [...new Set(rows.map((order) => order.rep))].map((rep) => {
      const theirs = rows.filter((order) => order.rep === rep && sellerPayout(order) > 0);
      return { rep, count: theirs.length, pay: theirs.reduce((sum, order) => sum + sellerPayout(order), 0) };
    }).filter((row) => row.count).sort((a, b) => b.pay - a.pay);
    const overrides = props.teams.flatMap((item) => {
      const leader = item.reps.find((rep) => teamLeaders.includes(rep));
      if (!leader) return [];
      const result = teamCompensation(item.reps, leader, rows);
      return [{ team: item.name, leader, installs: result.installs - result.leaderInstalls, total: result.overrideTotal }];
    });
    const fiber = (name: string) => ({ packageName: name, wifi: false, rep: "" });
    const oneLine: MobileSale = { newLines: 1, byodLines: 0, plan: "Welcome", protectLines: 0, autopay: true };
    return screen(<>
      {heading("Compensation", week === thisWeek ? "This week" : weekLabel(week))}{weekPicker}
      <section className="ph-hero">
        <span>Profit</span><strong>{money(profitIn(week))}</strong>
        <dl className="ph-lines"><div><dt>AGENT gets</dt><dd>{money(stack)}</dd></div>{wifi > 0 && <div><dt>Includes {plural(wifi, "Wi-Fi add-on")}</dt><dd>{money(wifi * ownerWifiPay)}</dd></div>}<div><dt>Paid to sellers</dt><dd>−{money(payIn(week))}</dd></div></dl>
      </section>
      <section className="ph-group"><h2>Paid to sellers</h2>{sellers.length
        ? <div className="ph-card ph-rows">{sellers.map((row) => <div key={row.rep}><span><strong>{row.rep}</strong><small>{plural(row.count, "order")}{teamLeaders.includes(row.rep) ? ", as team leader" : ""}</small></span><b>{money(row.pay)}</b></div>)}</div>
        : <p className="ph-none ph-left">No paid orders {week === thisWeek ? "this week yet" : "that week"}.</p>}</section>
      {overrides.length > 0 && <section className="ph-group"><h2>Leader overrides</h2><div className="ph-card ph-rows">{overrides.map((row) => <div key={row.team}><span><strong>{row.leader}</strong><small>{row.team}: {plural(row.installs, "team install")} at {money(overrideRate)}</small></span><b>{money(row.total)}</b></div>)}</div><p className="ph-small">Leaders earn an override on installs by their team, not on their own sales.</p></section>}
      <section className="ph-group"><h2>Pay per sale</h2>
        <table className="ph-card ph-table"><thead><tr><th scope="col">Package</th><th scope="col">AGENT</th><th scope="col">Rep</th><th scope="col">Leader</th></tr></thead><tbody>
          {Object.keys(repPayGrid).map((name) => <tr key={name}><th scope="row">{name}</th><td>{money(stackPayout(fiber(name)))}</td><td>{money(sellerPayout(fiber(name)))}</td><td>{money(sellerPayout({ ...fiber(name), rep: teamLeaders[0] }))}</td></tr>)}
          <tr><th scope="row">Verizon line</th><td>{money(stackPayout({ ...fiber(""), mobile: oneLine }))}+</td><td>{money(mobileRepPay.new)}</td><td>{money(mobileRepPay.new)}</td></tr>
        </tbody></table>
        <p className="ph-small">Whole Home Wi-Fi adds {money(ownerWifiPay)} for AGENT and nothing to seller pay. A Verizon line pays the seller {money(mobileRepPay.byod)} when the customer keeps their own phone, and AGENT gets more on bigger plans.</p>
      </section>
    </>);
  }

  if (tab === "Leads" && isOwner) {
    const count = Math.min(props.assignCount, unassigned);
    const tracked = Array.from(new Set(orders.map((order) => order.leadIndex)));
    return screen(<>
      {heading("Assign leads", `${unassigned} unassigned`)}
      <section className="ph-group"><h2>Who gets them?</h2><div className="ph-card ph-reps">{Object.keys(props.assignments).map((rep) => <button type="button" key={rep} aria-pressed={rep === props.assignRep} onClick={() => props.setAssignRep(rep)}><i aria-hidden="true" /><strong>{rep}</strong><span>{props.assignments[rep].length} assigned</span></button>)}</div></section>
      <section className="ph-group"><h2>How many?</h2><div className="ph-card ph-stepper"><button type="button" aria-label="One fewer" disabled={count <= 1} onClick={() => props.setAssignCount(count - 1)}><Icon name="minus" size={22} /></button><strong aria-live="polite">{count}</strong><button type="button" aria-label="One more" disabled={count >= unassigned} onClick={() => props.setAssignCount(count + 1)}><Icon name="plus" size={22} /></button></div></section>
      {tracked.length > 0 && <section className="ph-group">
        <h2>Tracked leads</h2>
        <div className="ph-card ph-leads">{tracked.map((index) => (
          <div key={index}><span><strong>{leads[index].name}</strong></span><Chip text={statusOf(index)} /></div>
        ))}</div>
      </section>}
      <div className="ph-bottom"><button type="button" className="ph-button" disabled={!unassigned} onClick={props.assignLeads}>{unassigned ? `Assign ${plural(count, "lead")} to ${props.assignRep}` : "All leads assigned"}</button></div>
    </>);
  }

  if (tab === "Leads") return screen(<LeadList heading={heading("Leads", `${toCall.length} left to call`)} rows={myLeads.map((index) => ({ index, lead: leads[index], status: statusOf(index), done: isDone(index) }))} next={toCall.length ? leads[toCall[0]].name : ""} openDialer={openDialer} openLead={setLeadView} />);

  if (tab === "Calendar") {
    const items = props.calendarMode === "appointments"
      ? appointments.map((item) => ({ key: `${item.leadIndex}-${item.date}-${item.time}`, date: item.date, time: item.time, who: leads[item.leadIndex].name, what: leads[item.leadIndex].address, open: () => openDialer(item.leadIndex) }))
      : live.filter((order) => order.status === "Pending Install").map((order) => ({ key: order.id, date: order.installDate, time: "", who: order.customer, what: `${orderDetail(order)}${isOwner ? `, sold by ${order.rep}` : ""}`, open: () => { setWeek(orderWeek(order)); go("Orders"); } }));
    return screen(<CalendarScreen key={props.calendarMode} heading={heading("Calendar", fromKey(today).toLocaleDateString("en-US", { month: "long", year: "numeric" }))} mode={props.calendarMode} setMode={props.setCalendarMode} today={today} items={items.sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))} />);
  }

  if (tab === "Orders") {
    const rows = ordersIn(week);
    const none = <p className="ph-none">{week === thisWeek ? "No orders this week yet. Submit a closed sale and it will show up here." : "No orders that week."}</p>;
    if (isOwner) return screen(<>
      {heading("Orders", "All reps")}{weekPicker}
      <section className="ph-hero ph-two"><div><span>Profit</span><strong>{money(profitIn(week))}</strong></div><div><span>Reps to be paid</span><strong>{money(payIn(week))}</strong></div></section>
      {rows.length ? rows.map((order) => <article className="ph-card ph-order" key={order.id}><div className="ph-order-top"><div><h3>{order.customer}</h3><p>{orderDetail(order)}</p>{order.elevated && <p>{elevatedLabel(order.elevated)}</p>}</div><Chip text={orderStatus(order, today)} tone={tones[order.status] ?? "grey"} /></div>{order.status !== "Canceled" && <div className="ph-order-foot"><span>{order.rep} earns {money(sellerPayout(order))}</span><strong>{money(orderProfit(order))} profit</strong></div>}</article>) : none}
    </>);
    return screen(<>
      {heading("Orders", "Your sales and pay")}{weekPicker}
      <section className="ph-hero"><span>Commission to be paid</span><strong>{money(payIn(week))}</strong><span>{plural(rows.filter((order) => live.includes(order)).length, "order")} submitted {week === thisWeek ? "this week" : "that week"}</span></section>
      {rows.length ? rows.map((order) => <article className="ph-card ph-order" key={order.id}><div className="ph-order-top"><div><h3>{order.customer}</h3><p>{orderDetail(order)}</p>{order.elevated && <p>{elevatedLabel(order.elevated)}</p>}</div><b>{order.status === "Canceled" ? "$0" : money(sellerPayout(order))}</b></div><div className="ph-steps" aria-hidden="true"><i className="on" /><i className={["Pending Install", "Installed"].includes(order.status) ? "on" : ""} /><i className={order.status === "Installed" ? "on" : ""} /></div><div className="ph-order-foot"><strong>{orderStatus(order, today)}</strong><span>{order.id}</span></div></article>) : none}
      <div className="ph-bottom"><button type="button" className="ph-button" onClick={() => setOverlay("sale")}><Icon name="plus" size={20} />Submit a sale</button></div>
    </>);
  }

  if (tab === "Leaderboard" && !teamSetup) return screen(<>
    <Board heading={heading("Leaderboard", "Ranked by completed installs")} accountName={accountName} teams={props.teams} orders={props.orders} />
    {isOwner && <button type="button" className="ph-button ph-quiet" onClick={() => setTeamSetup(true)}>Rename teams</button>}
  </>);

  if (tab !== "Dashboard") return <div className="ph ph-plain"><header className="ph-plain-head">{menuButton}{teamSetup && <button type="button" className="ph-round" aria-label="Back to leaderboard" onClick={() => setTeamSetup(false)}><Icon name="left" size={22} /></button>}<strong>{teamSetup ? "Team setup" : tab}</strong></header><div className="ph-plain-body">{props.fallback()}</div>{toast}{tabBar}</div>;

  if (isOwner) {
    const totals = teamTotals(props.teams, props.orders);
    return screen(<>
      {brandRow(menuButton)}
      <div className="ph-title"><h1>This week</h1><p>{weekLabel(thisWeek)}</p></div>
      <button type="button" className="ph-hero ph-hero-link" onClick={() => { setWeek(thisWeek); go("Orders"); }}><span>Profit</span><strong>{money(profitIn(thisWeek))}</strong><span>{money(payIn(thisWeek))} to be paid to reps</span></button>
      <section className="ph-card ph-nudge"><div><h2>{unassigned ? `${plural(unassigned, "lead")} unassigned` : "All leads assigned"}</h2><p>{unassigned ? "Nobody is calling them yet" : "Every lead has a rep"}</p></div>{unassigned > 0 && <button type="button" className="ph-button" onClick={() => go("Leads")}>Assign</button>}</section>
      <section className="ph-group"><h2>Team installs</h2><div className="ph-card ph-bars">{totals.map((team) => <div key={team.name}><span><strong>{team.name}</strong>{team.total > 0 && <i aria-hidden="true" className={team.rank === 1 ? "top" : ""} style={{ width: `${team.total / (totals[0].total || 1) * 100}%` }} />}</span><small>{team.scheduled} scheduled</small><b>{team.total}</b></div>)}</div></section>
    </>);
  }

  const now = new Date();
  const greeting = now.getHours() < 12 ? "Good morning" : now.getHours() < 18 ? "Good afternoon" : "Good evening";
  const visits = appointments.filter((item) => item.date === today).sort((a, b) => a.time.localeCompare(b.time));
  const installsToday = live.filter((order) => order.status === "Pending Install" && order.installDate === today);
  const weekOrders = ordersIn(thisWeek).filter((order) => live.includes(order));
  const openCalendar = (mode: CalendarMode) => { props.setCalendarMode(mode); go("Calendar"); };
  const left = Math.max(0, DAILY_DIAL_TARGET - dials);
  return screen(<>
    {brandRow(menuButton)}
    <div className="ph-title"><h1>{greeting}, {firstName(accountName)}</h1><p>{now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p></div>
    <section className="ph-hero ph-dials">
      <div><p><strong>{dials}</strong><span>of {DAILY_DIAL_TARGET} dials</span></p><b>{left ? `${left} to go` : "Target hit"}</b></div>
      <div className="ph-track" role="img" aria-label={`${dials} of ${DAILY_DIAL_TARGET} dials done`}><i style={{ width: `${Math.min(100, dials / DAILY_DIAL_TARGET * 100)}%` }} /></div>
      <button type="button" className="ph-button" onClick={() => openDialer()}><Icon name="phone" size={22} />Start dialing</button>
      <p className="ph-next">{toCall.length ? `Next up: ${leads[toCall[0]].name}, ${leads[toCall[0]].place.split(",")[0]}` : "No leads left to call"}</p>
    </section>
    <section className="ph-group"><h2>Today</h2><div className="ph-card ph-rows">{visits.map((item) => <button type="button" key={`${item.leadIndex}-${item.time}`} onClick={() => openCalendar("appointments")}><span><strong>{leads[item.leadIndex].name}</strong><small>{clock(item.time)}</small></span><Chip text="Appointment" tone="blue" /></button>)}{installsToday.map((order) => <button type="button" key={order.id} onClick={() => openCalendar("installs")}><span><strong>{order.customer}</strong><small>{orderDetail(order)}</small></span><Chip text="Install" tone="amber" /></button>)}{!visits.length && !installsToday.length && <p>Nothing booked today.</p>}</div></section>
    <div className="ph-card ph-rows"><button type="button" onClick={() => { setWeek(thisWeek); go("Orders"); }}><span><strong>Commission this week</strong><small>{plural(weekOrders.length, "order")}, {weekLabel(thisWeek)}</small></span><b>{money(payIn(thisWeek))}</b><Icon name="right" size={20} /></button></div>
  </>);
}

function LeadList({ heading, rows, next, openDialer, openLead }: { heading: ReactNode; rows: { index: number; lead: Lead; status: string; done: boolean }[]; next: string; openDialer: (index?: number | null) => void; openLead: (index: number) => void }) {
  const [filter, setFilter] = useState<"all" | "open" | "done">("all");
  const shown = rows.filter((row) => filter === "all" || (filter === "done") === row.done);
  return <>
    {heading}
    <Segment label="Show leads" options={[{ value: "all", text: "All" }, { value: "open", text: "To call" }, { value: "done", text: "Done" }]} value={filter} onPick={setFilter} />
    {shown.length ? <div className="ph-card ph-leads">{shown.map(({ index, lead, status, done }) => <div key={index}><button type="button" className="ph-lead-open" onClick={() => openLead(index)}><strong>{lead.name}</strong><small>{lead.place}</small></button><Chip text={status} /><button type="button" className={done ? "done" : ""} aria-label={`Call ${lead.name}`} onClick={() => openDialer(index)}><Icon name="phone" size={21} /></button></div>)}</div> : <p className="ph-none">{!rows.length ? "No leads yet. Your owner will assign some to you." : filter === "open" ? "You’ve called everyone on your list." : "No finished leads yet."}</p>}
    {next && <div className="ph-bottom"><button type="button" className="ph-button" onClick={() => openDialer()}>Start with {next}</button></div>}
  </>;
}

function CalendarScreen({ heading, mode, setMode, today, items }: { heading: ReactNode; mode: CalendarMode; setMode: (mode: CalendarMode) => void; today: string; items: { key: string; date: string; time: string; who: string; what: string; open: () => void }[] }) {
  const [day, setDay] = useState(today);
  const full = (key: string) => fromKey(key).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const card = (item: (typeof items)[number], showDate: boolean) => <button type="button" className="ph-card ph-event" key={item.key} onClick={item.open}><time>{showDate ? shortDay(item.date) : item.time ? clock(item.time) : "Install"}</time><span><strong>{item.who}</strong><small>{showDate && item.time ? `${clock(item.time)}, ` : ""}{item.what}</small></span></button>;
  const onDay = items.filter((item) => item.date === day);
  const later = items.filter((item) => item.date > day);
  return <>
    {heading}
    <Segment label="Show" options={[{ value: "appointments", text: "Appointments" }, { value: "installs", text: "Installs" }]} value={mode} onPick={setMode} />
    <div className="ph-days">{Array.from({ length: 7 }, (_, offset) => addDays(today, offset)).map((key) => <button type="button" key={key} aria-pressed={key === day} aria-label={full(key)} onClick={() => setDay(key)}><span>{fromKey(key).toLocaleDateString("en-US", { weekday: "short" })}</span><strong>{fromKey(key).getDate()}</strong><i aria-hidden="true" className={items.some((item) => item.date === key) ? "on" : ""} /></button>)}</div>
    <section className="ph-group"><h2>{day === today ? "Today" : full(day)}</h2>{onDay.length ? onDay.map((item) => card(item, false)) : <p className="ph-none ph-left">{mode === "installs" ? "No installs this day." : "No appointments this day."}</p>}</section>
    {later.length > 0 && <section className="ph-group"><h2>Coming up</h2>{later.map((item) => card(item, true))}</section>}
  </>;
}

function BookForm({ name, onBack, onBook }: { name: string; onBack: () => void; onBook: (date: string, time: string) => void }) {
  const [date, setDate] = useState(() => addDays(todayKey(), 1));
  const [time, setTime] = useState("10:00");
  return <form className="ph-sheet" onSubmit={(event) => { event.preventDefault(); onBook(date, time); }}>
    <h1>Book {name}</h1>
    <label className="ph-field">Date<input type="date" required min={dayKey(new Date())} value={date} onChange={(event) => setDate(event.target.value)} /></label>
    <label className="ph-field">Time<input type="time" required value={time} onChange={(event) => setTime(event.target.value)} /></label>
    <button type="submit" className="ph-button">Add to calendar</button>
    <button type="button" className="ph-button ph-quiet" onClick={onBack}>Back</button>
  </form>;
}

function SaleForm({ leads, choices, accountName, isOwner, onClose, onSubmit }: { leads: Lead[]; choices: number[]; accountName: string; isOwner: boolean; onClose: () => void; onSubmit: (sale: NewSale) => string }) {
  const [leadIndex, setLeadIndex] = useState(choices[0] ?? -1);
  const [packageName, setPackageName] = useState("1 Gig");
  const [product, setProduct] = useState<"fiber" | "mobile">("fiber");
  const [mobile, setMobile] = useState<MobileSale>({ newLines: 1, byodLines: 0, plan: "Simplicity", protectLines: 0, autopay: true });
  const [wifi, setWifi] = useState(false);
  const [security, setSecurity] = useState(false);
  const [installDate, setInstallDate] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [problem, setProblem] = useState("");
  const payFor = (name: string, forMobile = false) => { const sale = { packageName: name, wifi, rep: accountName, mobile: forMobile ? mobile : undefined }; return isOwner ? stackPayout(sale) : sellerPayout(sale); };
  const lines = mobileLines(mobile);
  const setCount = (key: "newLines" | "byodLines" | "protectLines", max: number) => (event: { target: { value: string } }) => {
    const next = { ...mobile, [key]: Math.max(0, Math.min(max, Math.floor(Number(event.target.value) || 0))) };
    setMobile({ ...next, protectLines: Math.min(next.protectLines, mobileLines(next)) });
  };
  const submit = (event: FormEvent) => { event.preventDefault(); setProblem(onSubmit({ leadIndex, packageName, wifi, security, installDate, orderNumber, mobile: product === "mobile" ? mobile : undefined })); };
  const header = <header className="ph-form-head"><button type="button" className="ph-round" aria-label="Back" onClick={onClose}><Icon name="left" size={22} /></button><h1>Submit a sale</h1></header>;
  if (!choices.length) return <div className="ph"><main className="ph-main">{header}<p className="ph-none">You need a lead before you can submit a sale. Your owner will assign some to you.</p></main></div>;
  return <form className="ph" onSubmit={submit}>
    <main className="ph-main">
      {header}
      <label className="ph-field">Customer<select value={leadIndex} onChange={(event) => setLeadIndex(Number(event.target.value))}>{choices.map((index) => <option key={index} value={index}>{leads[index].name}</option>)}</select></label>
      <fieldset className="ph-plans ph-products"><legend>Product</legend><button type="button" aria-pressed={product === "fiber"} onClick={() => setProduct("fiber")}><strong>Frontier Fiber</strong>Internet</button><button type="button" aria-pressed={product === "mobile"} onClick={() => setProduct("mobile")}><strong>Verizon Mobile</strong>Phone lines</button></fieldset>
      {product === "fiber" ? <>
        <fieldset className="ph-plans"><legend>Fiber speed</legend>{Object.keys(repPayGrid).map((name) => <button type="button" key={name} aria-pressed={name === packageName} onClick={() => setPackageName(name)}><strong>{name}</strong>You earn {money(payFor(name))}</button>)}</fieldset>
        <div className="ph-card ph-addons"><label>Whole Home Wi-Fi<input type="checkbox" checked={wifi} onChange={(event) => setWifi(event.target.checked)} /></label><label>Wi-Fi Security<input type="checkbox" checked={security} onChange={(event) => setSecurity(event.target.checked)} /></label></div>
      </> : <>
        <div className="ph-pair"><label className="ph-field">New lines<input type="number" inputMode="numeric" min={0} max={10} value={mobile.newLines} onChange={setCount("newLines", 10)} /></label><label className="ph-field">Own phone (BYOD)<input type="number" inputMode="numeric" min={0} max={10} value={mobile.byodLines} onChange={setCount("byodLines", 10)} /></label></div>
        <div className="ph-pair"><label className="ph-field">Plan<select value={mobile.plan} onChange={(event) => setMobile({ ...mobile, plan: event.target.value as MobileSale["plan"] })}>{mobilePlans.map((plan) => <option key={plan}>{plan}</option>)}</select></label><label className="ph-field">Mobile Protect lines<input type="number" inputMode="numeric" min={0} max={lines} value={mobile.protectLines} onChange={setCount("protectLines", lines)} /></label></div>
        <div className="ph-card ph-addons"><label>Autopay<input type="checkbox" checked={mobile.autopay} onChange={(event) => setMobile({ ...mobile, autopay: event.target.checked })} /></label></div>
      </>}
      <div className="ph-pair"><label className="ph-field">Install date<input type="date" required value={installDate} onChange={(event) => setInstallDate(event.target.value)} /></label><label className="ph-field">Order number<input type="text" autoCapitalize="characters" autoComplete="off" placeholder="Optional" value={orderNumber} onChange={(event) => { setOrderNumber(event.target.value); setProblem(""); }} /></label></div>
      <p className="ph-problem" role="alert">{problem}</p>
    </main>
    <footer className="ph-pay"><div><span>Your pay</span><strong aria-live="polite">{money(product === "mobile" ? payFor("", true) : payFor(packageName))}</strong></div><button type="submit" className="ph-button">Submit order</button></footer>
  </form>;
}

type Standing = { name: string; reps: string[]; total: number; scheduled: number };

// Completed installs first, then scheduled ones, the same order the computer view uses.
const compareRows = (a: Standing, b: Standing) => b.total - a.total || b.scheduled - a.scheduled;

const withRank = (rows: { name: string; reps: string[] }[], orders: Order[]) => {
  const count = (reps: string[], status: string) => orders.filter((order) => reps.includes(order.rep) && order.status === status).length;
  const sorted = rows.map((row) => ({ ...row, total: count(row.reps, "Installed"), scheduled: count(row.reps, "Pending Install") })).sort(compareRows);
  return sorted.map((row) => ({ ...row, rank: sorted.findIndex((other) => compareRows(other, row) === 0) + 1 }));
};

const teamTotals = (teams: Team[], orders: Order[]) => withRank(teams.map(({ name, reps }) => ({ name, reps })), orders);

function Board({ heading, accountName, teams, orders }: { heading: ReactNode; accountName: string; teams: Team[]; orders: Order[] }) {
  const [mode, setMode] = useState<"reps" | "teams">("reps");
  const names = [...new Set([...teams.flatMap((team) => team.reps), "Roniel"])];
  const rows = (mode === "reps" ? withRank(names.map((name) => ({ name, reps: [name] })), orders) : teamTotals(teams, orders)).map((row) => ({ ...row, mine: row.reps.includes(accountName) }));
  const mine = rows.find((row) => row.mine);
  // Top 5 reps or top 3 teams, plus your own row when you are further down.
  const leading = rows.slice(0, mode === "reps" ? 5 : 3);
  const shown = mine && !leading.includes(mine) ? [...leading, mine] : leading;
  const started = rows.some((row) => row.total || row.scheduled);
  const most = rows[0]?.total || 1;
  const ahead = mine && rows.filter((row) => row.rank < mine.rank).at(-1);
  const gap = mine && ahead ? ahead.total - mine.total + 1 : 0;
  return <>
    {heading}
    <Segment label="Rank" options={[{ value: "reps", text: "Reps" }, { value: "teams", text: "Teams" }]} value={mode} onPick={setMode} />
    <ol className="ph-card ph-bars ph-board">{shown.map((row) => { const top = row.rank === 1 && started; return <li key={row.name} className={row.mine ? "mine" : ""}><em className={top ? "top" : ""}>{started ? row.rank : "–"}</em><span><strong>{row.mine ? mode === "reps" ? "You" : `${row.name} (yours)` : row.name}</strong>{row.total > 0 && <i aria-hidden="true" className={row.mine || top ? "top" : ""} style={{ width: `${row.total / most * 100}%` }} />}</span><small>{row.scheduled} scheduled</small><b>{row.total}</b></li>; })}</ol>
    {!started && <p className="ph-note">No installs yet. The first one takes the lead.</p>}
    {mine && ahead && <p className="ph-note">{plural(gap, "more install")} {gap === 1 ? "puts" : "put"} {mode === "reps" ? "you" : "your team"} ahead of {ahead.name}.</p>}
  </>;
}

function SearchBox({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (value: string) => void }) {
  return <label className="ph-search"><Icon name="search" size={22} /><span className="ph-hide">{label}</span><input type="search" placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

function HelpScreen({ heading, isOwner, leader }: { heading: ReactNode; isOwner: boolean; leader?: string }) {
  const [query, setQuery] = useState("");
  const fiberPay = Object.entries(repPayGrid).map(([name, amount]) => `${name} ${money(amount)}`).join(", ");
  const answers: [string, string][] = [
    ["How are my dials counted?", `Every call you start from the dialer counts as one dial, whether or not they pick up. The goal is ${DAILY_DIAL_TARGET} a day, and the count starts over each day.`],
    ["Which week does an order count in?", "Weeks run Monday to Sunday. An order counts in the week it was submitted, even when the install is later."],
    ["What does each sale pay?", `Fiber pays reps ${fiberPay}. Team leaders get ${money(sellerPayout({ packageName: "1 Gig", wifi: false, rep: teamLeaders[0] }))} for any fiber sale. Verizon Mobile pays ${money(mobileRepPay.new)} a new line and ${money(mobileRepPay.byod)} a line where the customer keeps their own phone. Whole Home Wi-Fi doesn’t change seller pay.`],
    ["When does an order stop paying?", "Canceled orders and missed installs pay $0. If a missed install is rescheduled and installs, it pays again."],
    ["It says my order number is already in the list", "Each order number can only be used once. Check the number with your customer and enter it again, or leave it blank and the app makes one."],
    ["Where do my sales go?", "Every sale is also sent to ELEVATED, which keeps one sales record for the field and phone teams. Each order shows whether it was sent."],
    ...(isOwner ? [["How is profit worked out?", `Profit is what AGENT gets for an order minus what the seller is paid. Whole Home Wi-Fi adds ${money(ownerWifiPay)} for AGENT only.`] as [string, string]] : []),
  ];
  const words = query.trim().toLowerCase();
  const shown = answers.filter(([question, answer]) => `${question} ${answer}`.toLowerCase().includes(words));
  return <>
    {heading}
    <SearchBox label="Search help" placeholder="Search help" value={query} onChange={setQuery} />
    {shown.length ? <div className="ph-card ph-faq">{shown.map(([question, answer]) => <details key={question}><summary>{question}<Icon name="right" size={20} /></summary><p>{answer}</p></details>)}</div>
      : <p className="ph-none">Nothing matches “{query.trim()}”. Try another word.</p>}
    {!isOwner && <section className="ph-hero ph-gap"><b className="ph-hero-title">Still stuck?</b><span>{leader ? `Ask ${leader}, your team leader. They can fix leads, orders and pay.` : "Ask your team leader or the owner. They can fix leads, orders and pay."}</span></section>}
  </>;
}

function OperationsScreen({ heading, orders, isOwner, today, onStatus, onPayroll }: { heading: ReactNode; orders: Order[]; isOwner: boolean; today: string; onStatus: (id: string, status: Order["status"]) => void; onPayroll: () => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"All" | Order["status"]>("All");
  const words = query.trim().toLowerCase();
  const shown = [...orders].sort((a, b) => b.submittedAt - a.submittedAt)
    .filter((order) => (filter === "All" || order.status === filter) && `${order.customer} ${order.rep} ${order.id}`.toLowerCase().includes(words));
  return <>
    {heading}
    {isOwner && <button type="button" className="ph-button ph-outline" onClick={onPayroll}><Icon name="download" size={20} />Download this week’s payroll</button>}
    <SearchBox label="Search orders" placeholder={isOwner ? "Customer, rep or order number" : "Customer or order number"} value={query} onChange={setQuery} />
    <div className="ph-filters" role="group" aria-label="Show orders by status">{(["All", ...orderStatuses] as const).map((status) => <button type="button" key={status} aria-pressed={filter === status} onClick={() => setFilter(status)}>{status}<span>{status === "All" ? orders.length : orders.filter((order) => order.status === status).length}</span></button>)}</div>
    {shown.length ? shown.map((order) => <article className="ph-card ph-order" key={order.id}>
      <div className="ph-order-top"><div><h3>{order.customer}</h3><p>{orderDetail(order)}</p><p>{order.id}{isOwner ? `, sold by ${order.rep}` : ""}</p></div>{!isOwner && <Chip text={orderStatus(order, today)} tone={tones[order.status] ?? "grey"} />}</div>
      {isOwner && <label className="ph-field">Status<select value={order.status} onChange={(event) => onStatus(order.id, event.target.value as Order["status"])}>{orderStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>}
      {order.installDate && <div className="ph-order-foot"><span>Install {order.installDate === today ? "today" : shortDay(order.installDate)}</span>{order.elevated && <span>{elevatedLabel(order.elevated)}</span>}</div>}
    </article>) : <p className="ph-none">{orders.length ? "No orders match. Try another search or status." : "No orders yet. Submitted sales show up here."}</p>}
  </>;
}

function TeamsScreen({ heading, teams, orders, onSetup }: { heading: ReactNode; teams: Team[]; orders: Order[]; onSetup: () => void }) {
  const [pick, setPick] = useState("all");
  const chosen = teams.find((item) => item.id === pick);
  const stats = (reps: string[]) => {
    const sold = orders.filter((order) => reps.includes(order.rep) && order.status !== "Canceled");
    return { sold: sold.length, installed: sold.filter((order) => order.status === "Installed").length, pay: sold.reduce((sum, order) => sum + sellerPayout(order), 0) };
  };
  const reps = chosen ? chosen.reps : teams.flatMap((item) => item.reps);
  const total = stats(reps);
  const fill = (row: { sold: number; installed: number }) => row.sold ? <i className="ph-meter" aria-hidden="true"><i style={{ width: `${row.installed / row.sold * 100}%` }} /></i> : null;
  return <>
    {heading}
    <Segment label="Show" options={[{ value: "all", text: "All" }, ...teams.map((item) => ({ value: item.id, text: item.name.replace(/^Team /, "") }))]} value={pick} onPick={setPick} />
    <section className="ph-hero ph-stats">
      <div><strong>{total.sold}</strong><span>Sold</span></div>
      <div><strong>{total.installed}</strong><span>Installed</span></div>
      <div><strong>{total.sold ? `${Math.round(total.installed / total.sold * 100)}%` : "–"}</strong><span>Install rate</span></div>
      <div><strong>{reps.length}</strong><span>{reps.length === 1 ? "Rep" : "Reps"}</span></div>
    </section>
    <section className="ph-group"><h2>{chosen ? `Reps on ${chosen.name}` : "By team"}</h2><div className="ph-card ph-rows">
      {chosen ? chosen.reps.map((rep) => { const row = stats([rep]); return <div key={rep}><span><strong>{rep}</strong><small>{teamLeaders.includes(rep) ? "Team leader. " : ""}{row.sold} sold, {row.installed} installed</small>{fill(row)}</span><b>{money(row.pay)}</b></div>; })
        : teams.map((item) => { const row = stats(item.reps); const leader = item.reps.find((rep) => teamLeaders.includes(rep)); return <button type="button" key={item.id} onClick={() => setPick(item.id)}><span><strong>{item.name}</strong><small>{leader ? `Led by ${leader}, ` : ""}{plural(item.reps.length, "rep")}. {row.sold} sold, {row.installed} installed</small>{fill(row)}</span><b>{money(row.pay)}</b></button>; })}
      {chosen && !chosen.reps.length && <p>No reps on this team yet.</p>}
    </div><p className="ph-small">Amounts are what sellers earn from these orders.</p></section>
    <button type="button" className="ph-button ph-outline" onClick={onSetup}><Icon name="edit" size={20} />Rename teams or move reps</button>
  </>;
}

function TeamSetup({ head, teams, people, onSave }: { head: ReactNode; teams: Team[]; people: string[]; onSave: (teams: Team[]) => void }) {
  const [draft, setDraft] = useState(teams);
  const [pick, setPick] = useState(teams[0]?.id ?? "");
  const team = draft.find((item) => item.id === pick);
  const changed = JSON.stringify(draft) !== JSON.stringify(teams);
  const blank = draft.some((item) => !item.name.trim());
  // Puts a rep on one team (or none, with ""), taking them off any other.
  const move = (rep: string, to: string) => setDraft((items) => items.map((item) => ({ ...item, reps: item.id === to ? [...item.reps.filter((name) => name !== rep), rep] : item.reps.filter((name) => name !== rep) })));
  const loose = people.filter((name) => !draft.some((item) => item.reps.includes(name)));
  if (!team) return <>{head}<p className="ph-none">There are no teams to set up yet.</p></>;
  return <>
    {head}
    <Segment label="Pick a team" options={draft.map((item) => ({ value: item.id, text: item.name.replace(/^Team /, "") || "Unnamed" }))} value={pick} onPick={setPick} />
    <label className="ph-field">Team name<input type="text" value={team.name} onChange={(event) => setDraft((items) => items.map((item) => item.id === pick ? { ...item, name: event.target.value } : item))} /></label>
    <section className="ph-group"><h2>Reps on this team</h2><div className="ph-card ph-movers">
      {team.reps.map((rep) => <div key={rep}><i className="ph-initials" aria-hidden="true">{rep.split(" ").map((part) => part[0]).join("").slice(0, 2)}</i><span><strong>{rep}</strong><small>{teamLeaders.includes(rep) ? "Team leader" : "Rep"}</small></span>
        <label className="ph-field"><span className="ph-hide">Team for {rep}</span><select value={pick} onChange={(event) => move(rep, event.target.value)}>{draft.map((item) => <option key={item.id} value={item.id}>{item.name.replace(/^Team /, "") || "Unnamed"}</option>)}<option value="">No team</option></select></label></div>)}
      {!team.reps.length && <p>No reps on this team yet.</p>}
    </div></section>
    {loose.length > 0 && <label className="ph-field">Add a rep to {team.name || "this team"}<select value="" onChange={(event) => { if (event.target.value) move(event.target.value, pick); }}><option value="">Pick a rep</option>{loose.map((name) => <option key={name}>{name}</option>)}</select></label>}
    <p className="ph-small">{blank ? "Every team needs a name." : "Moving a rep doesn’t change who sold past orders."}</p>
    <div className="ph-bottom"><button type="button" className="ph-button" disabled={!changed || blank} onClick={() => onSave(draft.map((item) => ({ ...item, name: item.name.trim() })))}>{changed ? "Save changes" : "No changes yet"}</button></div>
  </>;
}
