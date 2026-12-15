"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent, ReactNode } from "react";
import { DAILY_DIAL_TARGET, addDays, mobileLines, mobilePlans, clock, dayKey, formatMoney as money, fromKey, orderProfit, orderWeek, repPayGrid, sellerPayout, shortDay, stackPayout, todayKey, weekLabel, weekStart } from "./rules";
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

const tones: Record<string, string> = { Ready: "green", Interested: "green", Installed: "green", New: "blue", Booked: "blue", "Pending Install": "blue", "Deposit received": "blue", "Follow up": "amber", "Proposal sent": "amber", "No answer": "amber" };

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

  useEffect(() => { window.scrollTo(0, 0); }, [tab, overlay, step, teamSetup]);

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

  const go = (next: string) => { setOverlay(null); setTeamSetup(false); setTab(next); };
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
        <button type="button" onClick={() => { drawer.current?.close(); props.show("The help center isn’t set up yet."); }}><Icon name="help" />Help center</button>
        <button type="button" onClick={props.signOut}><Icon name="out" />Sign out</button>
      </div>
    </dialog>
  </>;
  const heading = (title: string, detail: string) => <header className="ph-head"><div><h1>{title}</h1><p>{detail}</p></div>{menuButton}</header>;
  const brandRow = (button: ReactNode) => <div className="ph-brand"><span className="ph-mark" role="img" aria-label="AGENT" />{button}</div>;

  const tabButton = (text: string, icon: keyof typeof icons, target: string) => {
    const active = overlay === null && tab === target;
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

  if (tab === "Leads") return screen(<LeadList heading={heading("Leads", `${toCall.length} left to call`)} rows={myLeads.map((index) => ({ index, lead: leads[index], status: statusOf(index), done: isDone(index) }))} next={toCall.length ? leads[toCall[0]].name : ""} openDialer={openDialer} />);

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

function LeadList({ heading, rows, next, openDialer }: { heading: ReactNode; rows: { index: number; lead: Lead; status: string; done: boolean }[]; next: string; openDialer: (index?: number | null) => void }) {
  const [filter, setFilter] = useState<"all" | "open" | "done">("all");
  const shown = rows.filter((row) => filter === "all" || (filter === "done") === row.done);
  return <>
    {heading}
    <Segment label="Show leads" options={[{ value: "all", text: "All" }, { value: "open", text: "To call" }, { value: "done", text: "Done" }]} value={filter} onPick={setFilter} />
    {shown.length ? <div className="ph-card ph-leads">{shown.map(({ index, lead, status, done }) => <div key={index}><span><strong>{lead.name}</strong><small>{lead.place}</small></span><Chip text={status} /><button type="button" className={done ? "done" : ""} aria-label={`Call ${lead.name}`} onClick={() => openDialer(index)}><Icon name="phone" size={21} /></button></div>)}</div> : <p className="ph-none">{!rows.length ? "No leads yet. Your owner will assign some to you." : filter === "open" ? "You’ve called everyone on your list." : "No finished leads yet."}</p>}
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
