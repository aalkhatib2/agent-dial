"use client";

import { createContext, lazy, Suspense, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import "./tabs.css";
import "./calendar.css";
import "./performance.css";
import "./login.css";
import "./team-page.css";
import "./compensation.css";
import "./finance.css";
import "./orders.css";
import "./rep-payouts.css";
import "./sale-submission.css";
import "./leaderboard.css";
import "./live-calendar.css";
import "./split-calendar.css";
import "./install-leaderboard.css";
import "./orders-dashboard.css";
import "./operations.css";
import "./bridge.css";
import { Navigation, appNav, pathFor, tabFor, useIsPhone } from "./nav";
import { leavePage } from "./motion";
import "./motion.css";
import type { NewSale } from "./phone";
import { elevatedMessage, elevatedOrder, newSubmissionId, sendToElevated } from "./elevated";
import { mobileLines, mobilePackage, shortDay } from "./rules";
import type { Order } from "./rules";
import { leadsFromCsv, loadSavedLeads, saveLeads } from "./lead-import";
import type { Lead } from "./lead-import";
import { assignLeadsLive, createOwner, getSession, listAccounts, listLeads, loadActivity, signIn as signInLive, signOutLive, toLead, uploadLeads } from "./live-api";
import type { Account } from "./live-api";
import { pushChanges } from "./live-sync";
import type { Synced } from "./live-sync";
import { demoActivity, demoLeads, noLead } from "./workspace-data";
import { useBridgeState } from "./bridge-state";

// The phone design downloads only on phones.
const PhoneApp = lazy(() => import("./phone").then((module) => ({ default: module.PhoneApp })));

// The demo's sample teams and lead assignments.
const demoTeams = [{ id: "alpha", name: "Team Alpha", reps: ["Marcus Lee", "Nia Hart", "Alex Morgan", "Reese Nguyen"] }, { id: "elite", name: "Team Elite", reps: ["Jordan Blake", "Cameron Ross", "Taylor James", "Morgan Hill"] }, { id: "apex", name: "Team Apex", reps: ["Casey Rivers", "Sam Carter", "Jamie Grant", "Drew Adams"] }];
const demoAssignments: Record<string, number[]> = { Roniel: [3, 1, 2, 4], "Marcus Lee": [5, 6], "Nia Hart": [], "Alex Morgan": [], "Reese Nguyen": [] };

// The roles the one demo login (demo / demo) can be seen as, in switching order.
const demoRoles: [role: string, name: string][] = [["Owner", "Agent"], ["Sales Rep", "Roniel"], ["Sales Team Leader", "Marcus Lee"]];

/** Everything the pages share: who is signed in, their leads, calls and orders, and the actions on them. */
function useWorkspaceState() {
  const router = useRouter();
  const pathname = usePathname();
  const tab = tabFor(pathname);
  // Where the last navigation is headed, so asking for the same page twice adds one history entry.
  const destination = useRef(pathname);
  useEffect(() => { destination.current = pathname; }, [pathname]);
  const setTab = (next: string) => {
    const path = pathFor(next);
    if (path === destination.current) return;
    destination.current = path;
    leavePage(() => router.push(path));
  };
  const goHome = () => {
    if (destination.current === "/") return;
    destination.current = "/";
    router.replace("/");
  };

  const [dialing, setDialing] = useState(false);
  const [notice, setNotice] = useState("");
  const pack = "Meta Hot Leads";
  const [importedLeads, setImportedLeads] = useState<Lead[] | null>(() => loadSavedLeads());
  const leads = importedLeads ?? demoLeads;
  const [assignArea, setAssignArea] = useState("All areas");
  const [leadIndex, setLeadIndex] = useState(0);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [sessionError, setSessionError] = useState("");
  // "demo" uses the built-in demo accounts; "live" uses real accounts and leads from the private database.
  const [authMode, setAuthMode] = useState<"checking" | "demo" | "live" | "setup">("checking");
  const live = authMode === "live";
  // False while a live account's leads and activity are still loading.
  const [dataReady, setDataReady] = useState(true);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [me, setMe] = useState<Account | null>(null);
  const [ownerAllTeams, setOwnerAllTeams] = useState(true);
  const [selectedTeam, setSelectedTeam] = useState("Team Alpha");
  const [assignedRole, setAssignedRole] = useState("Owner");
  const [accountName, setAccountName] = useState("Agent");
  const [calledLeadIndexes, setCalledLeadIndexes] = useState<number[]>([]);
  const [submittedOrders, setSubmittedOrders] = useState<Order[]>([]);
  const [appointments, setAppointments] = useState<{ leadIndex: number; date: string; time: string }[]>([]);
  const [leadOutcomes, setLeadOutcomes] = useState<Record<number, { value: string; at: number }>>({});
  const [callsMade, setCallsMade] = useState<Record<string, number>>({});
  const [calendarMode, setCalendarMode] = useState<"appointments" | "installs">("appointments");
  const [leadAssignments, setLeadAssignments] = useState<Record<string, number[]>>(() => importedLeads ? { Roniel: [], "Marcus Lee": [], "Nia Hart": [], "Alex Morgan": [], "Reese Nguyen": [] } : demoAssignments);
  const [leadAssignmentRep, setLeadAssignmentRep] = useState("Roniel");
  const [leadAssignmentCount, setLeadAssignmentCount] = useState(1);
  const [managedTeams, setManagedTeams] = useState<{ id: string; name: string; reps: string[] }[]>(() => {
    const defaults = demoTeams;
    if (typeof window === "undefined") return defaults;
    try { const saved = window.localStorage.getItem("agent-dial-teams"); return saved ? JSON.parse(saved) : defaults; } catch { return defaults; }
  });
  // True when this site has the real database, so the demo there must stay apart from it.
  const liveSite = useRef(false);
  useEffect(() => {
    if (authMode === "demo" && liveSite.current) return; // the demo's sample teams never replace the saved ones
    window.localStorage.setItem("agent-dial-teams", JSON.stringify(managedTeams));
  }, [managedTeams, authMode]);
  const [teamAssignmentRep, setTeamAssignmentRep] = useState("Roniel");
  const [teamAssignmentTarget, setTeamAssignmentTarget] = useState("alpha");
  const updateStatus = (id: string, status: Order["status"], date?: string) => {
    const statusChangedAt = Date.now();
    setSubmittedOrders((orders) => orders.map((order) => order.id === id ? {
      ...order, status, statusChangedAt, ...(date && { installDate: date, install: shortDay(date) }),
    } : order));
  };
  const visibleOrders = submittedOrders.filter((order) => assignedRole === "Owner" || order.rep === accountName);
  const pending = visibleOrders.filter((order) => order.status === "Pending Install");
  // Apply oldest first so the latest sale determines each lead's status.
  const outcomes: Record<number, string> = {};
  for (const [index, call] of Object.entries(leadOutcomes)) outcomes[Number(index)] = call.value;
  for (const order of [...visibleOrders].reverse()) {
    const call = leadOutcomes[order.leadIndex];
    outcomes[order.leadIndex] = call && call.at > (order.statusChangedAt ?? order.submittedAt) ? call.value : order.status;
  }
  const [leadHistory, setLeadHistory] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<string[]>(["Operations workspace is ready."]);
  const currentLead = leads[leadIndex] ?? noLead;
  const isOwner = assignedRole === "Owner";
  const isTeamLeader = assignedRole === "Sales Team Leader";
  const nav = isOwner ? appNav : isTeamLeader ? appNav.filter((item) => item !== "Team") : appNav.filter((item) => !["Team", "Compensation"].includes(item));
  const show = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(""), 2400); };
  // Bridge, the team chat. It keeps checking for messages on every page, for the unread badge.
  const bridge = useBridgeState({ live, demo: authMode === "demo", me, accountName, assignedRole, teams: managedTeams, onBridge: tab === "Bridge", show });
  const dialsToday = callsMade[accountName] ?? 0;
  const countCall = () => setCallsMade((counts) => ({ ...counts, [accountName]: (counts[accountName] ?? 0) + 1 }));
  const markCalled = (called: number) => setCalledLeadIndexes((items) => [called, ...items.filter((index) => index !== called)]);
  const rememberCall = () => markCalled(leadIndex);
  const logOutcome = (lead: number, outcome: string) => {
    const at = Date.now();
    setLeadOutcomes((items) => ({ ...items, [lead]: { value: outcome, at } }));
  };
  const openLead = (index: number) => { setLeadIndex(index); setTab("Dialer"); };
  // Returns a message when the order can't be saved, or "" when it was.
  const submitSale = (sale: NewSale) => {
    const taken = submittedOrders.map((order) => order.id.toLowerCase());
    let nextNumber = 10500 + submittedOrders.length;
    while (taken.includes(`ag-${nextNumber}`)) nextNumber += 1;
    const id = sale.orderNumber.trim() || `AG-${nextNumber}`;
    if (taken.includes(id.toLowerCase())) return `Order ${id} is already in the list. Check the number.`;
    if (sale.mobile && mobileLines(sale.mobile) < 1) return "Add at least one mobile line.";
    const customer = leads[sale.leadIndex];
    const submissionId = newSubmissionId();
    const packageName = sale.mobile ? mobilePackage(sale.mobile) : sale.packageName;
    setSubmittedOrders((orders) => [{ leadIndex: sale.leadIndex, customer: customer.name, id, packageName, wifi: !sale.mobile && sale.wifi, security: !sale.mobile && sale.security, mobile: sale.mobile, rep: accountName, status: "Pending Install", install: shortDay(sale.installDate), installDate: sale.installDate, submittedAt: Date.now(), submissionId, elevated: "sending" }, ...orders]);
    // The server announces real sales in Bridge; the demo does it here.
    bridge.demoSale({ id, rep: accountName, packageName, wifi: !sale.mobile && sale.wifi, security: !sale.mobile && sale.security, install: shortDay(sale.installDate), mobile: sale.mobile });
    markCalled(sale.leadIndex);
    setTab("Orders");
    show(`Order ${id} submitted for ${customer.name}`);
    // Every sale also goes to ELEVATED, the one sales record for both teams.
    // Demo sales stay in the demo; they are never sent to ELEVATED.
    const sending = authMode === "demo" ? Promise.resolve({ state: "not connected" as const, problems: undefined as string[] | undefined }) : sendToElevated(elevatedOrder(sale, customer, accountName, submissionId));
    void sending.then(({ state, problems }) => {
      setSubmittedOrders((orders) => orders.map((order) => order.submissionId === submissionId ? { ...order, elevated: state } : order));
      show(`Order ${id} ${elevatedMessage[state]}${problems?.length ? `: ${problems[0]}` : ""}`);
    });
    return "";
  };
  const signOut = () => {
    if (authMode === "demo" && liveSite.current) { window.location.replace("/"); return; }
    if (live) {
      void signOutLive();
      synced.current = null;
      setMe(null); setAccounts([]); setImportedLeads(null); setLeadAssignments({}); setLeadIds([]);
      setSubmittedOrders([]); setAppointments([]); setCallsMade({});
      setCalledLeadIndexes([]); setLeadOutcomes({}); setLeadIndex(0);
    }
    setIsAuthenticated(false); setSessionError(""); setNotice(""); setDataReady(true); goHome();
  };
  // Loads the leads this account may see, and the team's accounts, from the private database.
  const loadLive = async (user: Account) => {
    const [serverLeads, team, activity] = await Promise.all([listLeads(), listAccounts(), loadActivity()]);
    const indexOf = new Map(serverLeads.map((lead, index) => [lead.id, index]));
    const outcomesNow = Object.fromEntries(activity.outcomes.flatMap((item) => indexOf.has(item.leadId) ? [[indexOf.get(item.leadId)!, { value: item.value, at: item.at }]] : [])) as Record<number, { value: string; at: number }>;
    const calledNow = [...activity.called].sort((a, b) => b.at - a.at).flatMap((item) => indexOf.has(item.leadId) ? [indexOf.get(item.leadId)!] : []);
    const appointmentsNow = activity.appointments.flatMap((item) => indexOf.has(item.leadId) ? [{ leadIndex: indexOf.get(item.leadId)!, date: item.date, time: item.time }] : []);
    const ordersNow: Order[] = activity.orders.map(({ leadId, ...order }) => ({ ...order, leadIndex: leadId !== null && indexOf.has(leadId) ? indexOf.get(leadId)! : -1 }));
    const teamsNow = activity.teams ?? managedTeams;
    synced.current = {
      outcomes: Object.fromEntries(Object.entries(outcomesNow).map(([index, item]) => [index, `${item.value}|${item.at}`])),
      called: new Set(calledNow),
      dials: activity.dials[user.displayName] ?? 0,
      appointments: new Set(appointmentsNow.map((item) => `${item.leadIndex}|${item.date}|${item.time}`)),
      orders: Object.fromEntries(ordersNow.map((order) => [order.id, JSON.stringify(order)])),
      teams: JSON.stringify(teamsNow),
    };
    setLeadIds(serverLeads.map((lead) => lead.id));
    setLeadOutcomes(outcomesNow);
    setCalledLeadIndexes(calledNow);
    setCallsMade(activity.dials);
    setAppointments(appointmentsNow);
    setSubmittedOrders(ordersNow);
    setManagedTeams(teamsNow);
    const reps = team.filter((account) => account.role !== "Owner");
    const indexesFor = (id: number) => serverLeads.flatMap((lead, index) => lead.assignedTo === id ? [index] : []);
    setAccounts(team);
    setImportedLeads(serverLeads.map(toLead));
    setLeadAssignments(user.role === "Owner" ? Object.fromEntries(reps.map((rep) => [rep.displayName, indexesFor(rep.id)])) : { [user.displayName]: serverLeads.map((_, index) => index) });
    setLeadAssignmentRep((current) => reps.some((rep) => rep.displayName === current) ? current : reps[0]?.displayName ?? "");
  };
  // What the database already has, so only changes are sent. Null until the first load (and in demo mode).
  const synced = useRef<Synced | null>(null);
  const [leadIds, setLeadIds] = useState<number[]>([]);
  const enterLive = (user: Account) => {
    saveLeads(null); // real leads are never kept in the browser's storage
    setAuthMode("live");
    setMe(user); setAssignedRole(user.role); setAccountName(user.displayName);
    synced.current = null;
    setImportedLeads([]); setLeadAssignments({}); setCalledLeadIndexes([]); setLeadOutcomes({}); setLeadIndex(0); setAssignArea("All areas");
    setSubmittedOrders([]); setAppointments([]); setCallsMade({});
    setDataReady(false);
    setIsAuthenticated(true);
    loadLive(user).catch((error) => show(error instanceof Error ? error.message : "Couldn’t load leads.")).finally(() => setDataReady(true));
  };
  const enterDemo = (role: string, name: string) => {
    setAssignedRole(role);
    setAccountName(name);
    if (role === "Sales Team Leader") setSelectedTeam("Team Alpha");
    setIsAuthenticated(true);
  };
  // Signing in to the demo starts it as the admin, with a sample day of activity.
  // On the live site it runs only in this browser: nothing is loaded from or saved to the database.
  const startDemo = () => {
    const demo = demoActivity();
    if (liveSite.current) {
      setAuthMode("demo");
      synced.current = null;
      setMe(null); setAccounts([]); setLeadIds([]);
      setImportedLeads(null); setLeadAssignments(demoAssignments); setManagedTeams(demoTeams); setLeadIndex(0);
    }
    const leadCount = liveSite.current ? demoLeads.length : leads.length;
    setSubmittedOrders(demo.orders); setCallsMade(demo.callsMade); setLeadOutcomes(demo.leadOutcomes);
    setCalledLeadIndexes(demo.called); setAppointments(demo.appointments.filter((item) => item.leadIndex < leadCount));
    enterDemo(...demoRoles[0]);
  };
  // The demo account can be seen as each role in turn. There's no visible control:
  // clicking your avatar in the sidebar, or your name in the phone menu, moves to the next one.
  const switchDemoRole = () => {
    if (authMode !== "demo") return;
    const at = demoRoles.findIndex(([role]) => role === assignedRole);
    const [role, name] = demoRoles[(at + 1) % demoRoles.length];
    enterDemo(role, name);
    if (tab === "Team" || (role === "Sales Rep" && tab === "Compensation")) goHome();
    show(`Viewing the demo as ${role === "Owner" ? "the admin" : `a ${role.toLowerCase()}`}`);
  };
  useEffect(() => {
    let cancelled = false;
    getSession().then((session) => {
      if (cancelled) return;
      if (!session.configured) { setAuthMode("demo"); return; }
      liveSite.current = true;
      setAuthMode(session.needsSetup ? "setup" : "live");
      if (session.user) enterLive(session.user);
    }).catch((error) => { if (!cancelled) { setAuthMode("live"); setSessionError(error.message); } });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Sends every new call, outcome, appointment, order and team change to the database.
  useEffect(() => {
    if (!live || !synced.current) return;
    pushChanges(synced.current, { leadIds, leadOutcomes, calledLeadIndexes, callsMade, appointments, submittedOrders, managedTeams, accountName, assignedRole },
      (error) => show(error instanceof Error ? `Not saved: ${error.message}` : "Not saved. Check your connection."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, leadIds, leadOutcomes, calledLeadIndexes, callsMade, appointments, submittedOrders, managedTeams]);
  // Picks up other people's work (new orders, reps' calls) every minute while the page is open.
  useEffect(() => {
    if (!live || !me) return;
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") loadLive(me).catch(() => undefined); }, 60_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, me]);
  const assignLeads = () => {
    if (live) {
      const rep = accounts.find((account) => account.displayName === leadAssignmentRep);
      if (!rep || !me) return;
      assignLeadsLive(rep.id, leadAssignmentCount, assignArea).then(async ({ assigned }) => {
        await loadLive(me);
        if (!assigned) { show("There are no unassigned leads left."); return; }
        const message = `${assigned} lead${assigned === 1 ? "" : "s"} assigned to ${rep.displayName}`;
        setLeadHistory((items) => [message, ...items]);
        setNotifications((items) => [message, ...items]);
        show(message);
      }).catch((error) => show(error instanceof Error ? error.message : "Couldn’t assign leads."));
      return;
    }
    const claimed = new Set(Object.values(leadAssignments).flat());
    const available = leads.map((_, index) => index).filter((index) => !claimed.has(index) && (assignArea === "All areas" || leads[index].area === assignArea));
    const indexes = available.slice(0, leadAssignmentCount);
    if (!indexes.length) { show("There are no unassigned leads left."); return; }
    setLeadAssignments((current) => ({ ...current, [leadAssignmentRep]: [...(current[leadAssignmentRep] ?? []), ...indexes] }));
    setLeadHistory((items) => [`${indexes.length} lead${indexes.length === 1 ? "" : "s"} assigned to ${leadAssignmentRep}`, ...items]);
    setNotifications((items) => [`${indexes.length} new lead${indexes.length === 1 ? "" : "s"} assigned to ${leadAssignmentRep}`, ...items]);
    show(`${indexes.length} lead${indexes.length === 1 ? "" : "s"} assigned to ${leadAssignmentRep}`);
  };
  // Imported lead lists replace the demo leads. Lead positions change, so old assignments and call marks are cleared.
  const resetLeadWork = () => {
    setLeadAssignments((current) => Object.fromEntries(Object.keys(current).map((rep) => [rep, []])));
    setCalledLeadIndexes([]);
    setLeadOutcomes({});
    setLeadIndex(0);
    setAssignArea("All areas");
  };
  const importLeads = async (files: FileList) => {
    const lists = await Promise.all(Array.from(files).map(async (file) => leadsFromCsv(await file.text(), file.name.replace(/\.csv$/i, ""))));
    const imported = lists.flat();
    if (!imported.length) { show("No leads found in that file."); return; }
    if (live && me) {
      show(`Uploading ${imported.length.toLocaleString()} leads…`);
      try {
        const { added, updated, skipped } = await uploadLeads(imported);
        await loadLive(me);
        const left = [skipped.field && `${skipped.field.toLocaleString()} the field team has`, skipped.sold && `${skipped.sold.toLocaleString()} already sold`].filter(Boolean);
        show(`${added.toLocaleString()} new leads added${updated ? `, ${updated.toLocaleString()} updated` : ""}${left.length ? `. Left out: ${left.join(", ")}` : ""}`);
      } catch (error) {
        show(error instanceof Error ? error.message : "Upload failed.");
      }
      return;
    }
    setImportedLeads(imported);
    resetLeadWork();
    const saved = saveLeads(imported);
    show(`${imported.length.toLocaleString()} leads imported${saved ? "" : " (too large to keep after a refresh)"}`);
  };
  const clearImportedLeads = () => { setImportedLeads(null); saveLeads(null); resetLeadWork(); show("Back to demo leads"); };

  return {
    tab, setTab, goHome, dialing, setDialing, notice, show, pack, leads, importedLeads, assignArea, setAssignArea,
    leadIndex, setLeadIndex, currentLead, openLead, isAuthenticated, sessionError, authMode, live, dataReady, accounts, me,
    ownerAllTeams, setOwnerAllTeams, selectedTeam, setSelectedTeam, assignedRole, accountName, isOwner, isTeamLeader, nav,
    calledLeadIndexes, submittedOrders, appointments, setAppointments, outcomes, pending, dialsToday, calendarMode, setCalendarMode,
    leadAssignments, leadAssignmentRep, setLeadAssignmentRep, leadAssignmentCount, setLeadAssignmentCount,
    managedTeams, setManagedTeams, teamAssignmentRep, setTeamAssignmentRep, teamAssignmentTarget, setTeamAssignmentTarget,
    leadHistory, notifications, setNotifications, updateStatus, countCall, markCalled, rememberCall, logOutcome, submitSale,
    signOut, loadLive, enterLive, enterDemo, startDemo, switchDemoRole, callsMade, leadOutcomes, assignLeads, importLeads, clearImportedLeads,
    bridge,
  };
}

type WorkspaceValue = ReturnType<typeof useWorkspaceState>;
const WorkspaceContext = createContext<WorkspaceValue | null>(null);

/** The shared workspace, for any page inside the signed-in app. */
export function useWorkspace() {
  const workspace = useContext(WorkspaceContext);
  if (!workspace) throw new Error("useWorkspace is only available inside the signed-in workspace.");
  return workspace;
}

/** Signs people in and draws the sidebar once, around whichever page is open. */
export function Workspace({ children }: { children: ReactNode }) {
  const workspace = useWorkspaceState();
  const { isAuthenticated, authMode, tab, nav, dataReady } = workspace;
  const isPhone = useIsPhone();
  const router = useRouter();
  const allowed = nav.includes(tab);
  const navKey = nav.join();
  // Fetches every page this account can open in the background, so switching pages is instant.
  useEffect(() => {
    if (!isAuthenticated) return;
    for (const item of navKey.split(",")) router.prefetch(pathFor(item));
  }, [isAuthenticated, navKey, router]);
  // Starts the phone design downloading while the session is still being checked.
  useEffect(() => { if (isPhone) void import("./phone"); }, [isPhone]);
  // An address that isn't a page, or a page this role can't open, goes back to the dashboard.
  useEffect(() => {
    if (isAuthenticated && !allowed) workspace.goHome();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, allowed]);
  // Blurs the page while a live account's data loads, then fades it in sharp.
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-loading", isAuthenticated && !dataReady);
  }, [isAuthenticated, dataReady]);

  if (!isAuthenticated) {
    if (authMode === "checking") return <Splash />;
    return <SignIn authMode={authMode} sessionError={workspace.sessionError} enterLive={workspace.enterLive} startDemo={workspace.startDemo} />;
  }
  const page = allowed ? children : null;
  const w = workspace;
  return <WorkspaceContext.Provider value={workspace}>
    {isPhone ? <Suspense fallback={<PhoneLoading />}><PhoneApp
      key={w.accountName}
      tab={w.tab} setTab={w.setTab} nav={w.nav} accountName={w.accountName} assignedRole={w.assignedRole}
      leads={w.leads} assignments={w.leadAssignments} called={w.calledLeadIndexes} outcomes={w.outcomes} dials={w.dialsToday}
      startCall={(index) => { w.markCalled(index); w.countCall(); }} logOutcome={w.logOutcome}
      appointments={w.appointments} bookAppointment={(appointment) => w.setAppointments((items) => [...items, appointment])}
      orders={w.submittedOrders} submitSale={w.submitSale}
      calendarMode={w.calendarMode} setCalendarMode={w.setCalendarMode}
      teams={w.managedTeams} setTeams={w.setManagedTeams} switchRole={w.switchDemoRole} updateStatus={(id, status) => w.updateStatus(id, status)}
      assignRep={w.leadAssignmentRep} setAssignRep={w.setLeadAssignmentRep} assignCount={w.leadAssignmentCount} setAssignCount={w.setLeadAssignmentCount} assignLeads={w.assignLeads}
      show={w.show} notice={w.notice} signOut={w.signOut} fallback={() => <main className="app-shell">{page}</main>}
    /></Suspense> : <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div>
        <div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div>
        <Navigation items={w.nav} active={w.tab} go={w.setTab} badges={{ Bridge: w.bridge.unreadTotal }} />
        <div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange" onClick={w.switchDemoRole}>{w.accountName[0]}</div><div><strong>{w.accountName}</strong><small>{w.assignedRole}</small></div><button type="button" className="sign-out-button" onClick={w.signOut}>Sign out</button></div></div>
      </aside>
      {page}
      {w.notice && <div className="toast" role="status">✓ {w.notice}</div>}
    </main>}
  </WorkspaceContext.Provider>;
}

/** Shown for the moment it takes to check whether someone is already signed in. */
function Splash() {
  return <main className="app-splash" role="status" aria-label="Loading AGENT Dial">
    <span className="brand-mark" aria-hidden="true" />
    <span className="app-splash-name">AGENT<span className="brand-dot">.</span></span>
  </main>;
}

/** Holds the phone layout's place while its code downloads. */
function PhoneLoading() {
  return <div className="ph" aria-busy="true"><main className="ph-main">
    <div className="skeleton skeleton-title" /><div className="skeleton skeleton-hero" /><div className="skeleton skeleton-row" /><div className="skeleton skeleton-row" />
  </main></div>;
}

function SignIn({ authMode, sessionError, enterLive, startDemo }: {
  authMode: "checking" | "demo" | "live" | "setup";
  sessionError: string;
  enterLive: (user: Account) => void;
  startDemo: () => void;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState(sessionError);
  const [signingIn, setSigningIn] = useState(false);
  const [setupCode, setSetupCode] = useState("");
  const [setupName, setSetupName] = useState("");
  const signIn = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (authMode === "checking" || signingIn) return;
    if (username.trim().toLowerCase() === "demo" && password === "demo") return startDemo();
    if (authMode === "live") {
      setSigningIn(true);
      signInLive(username, password).then(({ user }) => { setPassword(""); enterLive(user); })
        .catch((error) => { setLoginError(error instanceof Error ? error.message : "Sign-in failed."); setSigningIn(false); });
      return;
    }
    setLoginError("Those details don’t match an account.");
  };
  const setUpOwner = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSigningIn(true);
    createOwner({ code: setupCode, displayName: setupName, username, password })
      .then(({ user }) => { setPassword(""); setSetupCode(""); enterLive(user); })
      .catch((error) => { setLoginError(error instanceof Error ? error.message : "Setup failed."); setSigningIn(false); });
  };
  return <main className="login-page"><section className="login-panel"><div className="login-brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="login-copy"><p className="eyebrow">AGENT DIAL</p><h1>Welcome back.</h1><p>Sign in to your operations workspace.</p></div>{authMode === "setup" ? <form onSubmit={setUpOwner}><p className="setup-note">First-time setup: create the owner account. You need the setup code you saved in Vercel.</p><label>Setup code<input type="password" autoComplete="off" value={setupCode} onChange={(event) => { setSetupCode(event.target.value); setLoginError(""); }} /></label><label>Your name<input value={setupName} onChange={(event) => setSetupName(event.target.value)} placeholder="Adam" /></label><label>Username<input autoComplete="username" value={username} onChange={(event) => { setUsername(event.target.value); setLoginError(""); }} placeholder="Choose a username" /></label><label>Password<input autoComplete="new-password" type="password" value={password} onChange={(event) => { setPassword(event.target.value); setLoginError(""); }} placeholder="At least 8 characters" /></label>{loginError && <p className="login-error">{loginError}</p>}<button type="submit" disabled={signingIn}>Create owner account →</button></form> : <form onSubmit={signIn}><label>Username<input autoComplete="username" value={username} onChange={(event) => { setUsername(event.target.value); setLoginError(""); }} placeholder="Enter username" /></label><label>Password<input autoComplete="current-password" type="password" value={password} onChange={(event) => { setPassword(event.target.value); setLoginError(""); }} placeholder="Enter password" /></label>{loginError && <p className="login-error">{loginError}</p>}<button type="submit" disabled={authMode === "checking" || signingIn}>{signingIn ? "Signing in…" : "Sign in to AGENT Dial →"}</button></form>}</section><aside className="login-art"><div className="art-grid"/><div className="art-copy"><p className="eyebrow">ONE PLATFORM. ONE PACE.</p><h2>Every lead,<br/>moving forward.</h2><p>Dial, schedule, install, and grow—all from the AGENT command center.</p></div></aside></main>;
}
