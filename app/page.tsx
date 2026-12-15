"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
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
import { PhoneApp, useIsPhone, Navigation, appNav } from "./phone";
import type { NewSale } from "./phone";
import { elevatedLabel, elevatedMessage, elevatedOrder, newSubmissionId, sendToElevated } from "./elevated";
import { mobileLines, mobilePackage, mobilePlans, mobileRepPay, stackPayout, teamLeaders, teamCompensation, overrideRate, orderStatuses, DAILY_DIAL_TARGET, formatMoney, fromKey, orderProfit, orderWeek, ownerWifiPay, sellerPayout, shortDay, todayKey, weekLabel, weekStart } from "./rules";
import type { MobileSale, Order } from "./rules";
import { leadsFromCsv, loadSavedLeads, saveLeads } from "./lead-import";
import type { Lead } from "./lead-import";
import { AccountsPanel } from "./accounts";
import { assignLeadsLive, createOwner, getSession, listAccounts, listLeads, loadActivity, signIn as signInLive, signOutLive, toLead, uploadLeads } from "./live-api";
import type { Account } from "./live-api";
import { pushChanges } from "./live-sync";
import type { Synced } from "./live-sync";

const demoLeads: Lead[] = [
  { area: "Demo", name: "Avery Collins", place: "Atlanta, GA", phone: "(404) 555-0182", address: "1843 Juniper Street, Atlanta, GA 30303", pack: "Meta Hot Leads", score: 96, status: "Ready", time: "2m ago" },
  { area: "Demo", name: "Jordan Parker", place: "Marietta, GA", phone: "(678) 555-0127", address: "86 Maplewood Lane, Marietta, GA 30060", pack: "Fresh Drop", score: 91, status: "New", time: "7m ago" },
  { area: "Demo", name: "Sasha Brooks", place: "Decatur, GA", phone: "(470) 555-0176", address: "412 West Ponce Ave, Decatur, GA 30030", pack: "Public Leads", score: 84, status: "Follow up", time: "12m ago" },
  { area: "Demo", name: "Mila Ortiz", place: "Sandy Springs, GA", phone: "(770) 555-0191", address: "250 Lake Forest Drive, Sandy Springs, GA 30328", pack: "Meta Hot Leads", score: 93, status: "Ready", time: "18m ago" },
  { area: "Demo", name: "Morgan Reed", place: "Atlanta, GA", phone: "(404) 555-0164", address: "245 Pinehurst Drive, Atlanta, GA 30309", pack: "Appointment", score: 98, status: "Booked", time: "Today, 10:30 AM" },
  { area: "Demo", name: "Riley Chen", place: "Smyrna, GA", phone: "(770) 555-0138", address: "19 Atlanta Road, Smyrna, GA 30080", pack: "Fresh Drop", score: 89, status: "New", time: "25m ago" },
  { area: "Demo", name: "Devon Price", place: "Roswell, GA", phone: "(678) 555-0149", address: "731 Canton Street, Roswell, GA 30075", pack: "Public Leads", score: 82, status: "Ready", time: "31m ago" },
  { area: "Demo", name: "Harper Ellis", place: "Tucker, GA", phone: "(470) 555-0113", address: "58 Main Street, Tucker, GA 30084", pack: "Meta Hot Leads", score: 90, status: "Ready", time: "38m ago" },
  { area: "Demo", name: "Quinn Foster", place: "Dunwoody, GA", phone: "(404) 555-0155", address: "364 Mount Vernon Road, Dunwoody, GA 30338", pack: "Fresh Drop", score: 87, status: "New", time: "44m ago" },
  { area: "Demo", name: "Rowan Hayes", place: "Kennesaw, GA", phone: "(770) 555-0170", address: "92 Cherokee Street, Kennesaw, GA 30144", pack: "Public Leads", score: 80, status: "New", time: "52m ago" },
];


const team = [
  ["01", "Marcus Lee", "M", "0", "$0", "0%", "blue"],
  ["02", "Nia Hart", "N", "0", "$0", "0%", "violet"],
  ["03", "Alex Morgan", "A", "0", "$0", "0%", "orange"],
  ["04", "Reese Nguyen", "R", "0", "$0", "0%", "green"],
];

const calendarDays = [
  "", "", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "", "", "",
];
const calendarEvents: Record<string, { label: string; type: "appointment" | "install" }[]> = {
  "8": [{ label: "Estimate · King", type: "appointment" }],
  "10": [{ label: "Site visit · Reed", type: "appointment" }],
  "12": [{ label: "Site visit · Reed", type: "appointment" }, { label: "Install · Diaz", type: "install" }],
  "15": [{ label: "Install · Ellis", type: "install" }],
  "18": [{ label: "Follow-up · James", type: "appointment" }],
  "23": [{ label: "Install · Vaughn", type: "install" }],
};
const payPlans = {
  Owner: [["1 Gig", "$500"], ["2 Gig", "$525"], ["5 Gig", "$550"], ["7 Gig", "$575"]],
  "Sales Rep": [["1 Gig", "$150"], ["2 Gig", "$200"], ["5 Gig", "$250"], ["7 Gig", "$300"]],
};
const dailyDialTarget = DAILY_DIAL_TARGET;

// Lets every desktop sidebar sign out without passing the handler through each page.
const SignOutContext = createContext<() => void>(() => {});
function SignOutButton() {
  const signOut = useContext(SignOutContext);
  return <button type="button" className="sign-out-button" onClick={signOut}>Sign out</button>;
}

function OrdersDashboardView({ setTab, show, submittedOrders, accountName, assignedRole }: { setTab: (tab: string) => void; show: (message: string) => void; submittedOrders: Order[]; accountName: string; assignedRole: string }) {
  const isOwner = assignedRole === "Owner";
  const isTeamLeader = assignedRole === "Sales Team Leader";
  const navItems = isOwner ? appNav : isTeamLeader ? appNav.filter((item) => item !== "Team") : appNav.filter((item) => !["Team", "Compensation"].includes(item));
  const thisWeek = weekStart(todayKey());
  const thisWeekLabel = weekLabel(thisWeek);
  const weekOrders = submittedOrders
    .filter((order) => (isOwner || order.rep === accountName) && orderWeek(order) === thisWeek);
  const payableOrders = weekOrders.filter((order) => order.status !== "Canceled");
  const toBePaidOut = payableOrders.reduce((sum, order) => sum + sellerPayout(order), 0);
  const weekProfit = payableOrders.reduce((sum, order) => sum + orderProfit(order), 0);
  const statusClass = (status: string) => status === "Installed" ? "status ready" : "status";
  return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><Navigation items={navItems} active="Orders" go={setTab} /><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><SignOutButton /></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">THIS WEEK · {thisWeekLabel.toUpperCase()}</p><h1>Orders.</h1><p className="subtitle">{isOwner ? "Every order submitted this week, the commission due, and AGENT profit." : "Orders you submitted this week and the commission you are due."}</p></div></header>
    <section className="payout-total"><div><p className="eyebrow">{isOwner ? "COMMISSION TO BE PAID OUT THIS WEEK" : "YOUR COMMISSION TO BE PAID OUT THIS WEEK"}</p><strong>{formatMoney(toBePaidOut)}</strong><span>{payableOrders.length} order{payableOrders.length === 1 ? "" : "s"} this week</span></div><i>DUE</i></section>
    <section className="panel order-payouts">
      {isOwner ? <div className="owner-order-head"><span>Sold by</span><span>Customer</span><span>Package</span><span>Status</span><span>To be paid</span><span>Profit</span></div> : <div className="rep-only-head"><span>Customer / order</span><span>Package</span><span>Status</span><span>To be paid</span></div>}
      {weekOrders.map((order) => {
        const canceled = order.status === "Canceled";
        const details = <><div><strong>{order.customer}</strong><small>{order.id} · Install {order.install}{order.elevated && ` · ${elevatedLabel(order.elevated)}`}</small></div><div><b>{order.packageName}</b>{order.wifi && <small>+ Whole Home Wi-Fi</small>}</div><span className={statusClass(order.status)}>{order.status}</span><strong className="rep-pay">{formatMoney(canceled ? 0 : sellerPayout(order))}</strong></>;
        return <button className={isOwner ? "owner-order-row" : "rep-only-row"} key={order.id} onClick={() => show(`${order.id} opened — demo mode`)}>{isOwner && <span>{order.rep}</span>}{details}{isOwner && <strong className="order-profit">{formatMoney(canceled ? 0 : orderProfit(order))}</strong>}</button>;
      })}
      {!weekOrders.length && <div className="empty-calendar"><span>○</span><p>No orders this week yet. Submit a closed sale from the Dialer and it will appear here.</p></div>}
    </section>
    {isOwner && <section className="agent-commission-summary"><div><p>Orders this week</p><strong>{payableOrders.length}</strong><span>Submitted {thisWeekLabel}</span></div><div><p>AGENT profit this week</p><strong>{formatMoney(weekProfit)}</strong><span>Stack payout less rep payout</span></div></section>}
  </section></main>;
}

// Search box + filtered rep picker used wherever the Owner assigns reps.
function RepSearchPicker({ reps, value, onChange, label = "Sales rep" }: { reps: string[]; value: string; onChange: (rep: string) => void; label?: string }) {
  const [query, setQuery] = useState("");
  const matches = reps.filter((rep) => rep.toLowerCase().includes(query.trim().toLowerCase()));
  const search = (next: string) => {
    setQuery(next);
    const found = reps.filter((rep) => rep.toLowerCase().includes(next.trim().toLowerCase()));
    if (!found.includes(value)) onChange(found[0] ?? "");
  };
  return <><label className="rep-search">Search reps<input type="search" value={query} onChange={(event) => search(event.target.value)} placeholder="Type a name" aria-label="Search reps" /></label><label>{label}<select value={matches.includes(value) ? value : ""} disabled={!matches.length} onChange={(event) => onChange(event.target.value)}>{matches.length ? matches.map((rep) => <option key={rep}>{rep}</option>) : <option value="">No reps match</option>}</select></label></>;
}

function LeadsView({ leads, reps, live, leadsImported, importLeads, clearImportedLeads, assignArea, setAssignArea, outcomes, setTab, accountName, assignedRole, assignments, calledLeadIndexes, leadAssignmentRep, setLeadAssignmentRep, leadAssignmentCount, setLeadAssignmentCount, assignLeads, openLead }: { leads: Lead[]; reps: string[]; live: boolean; leadsImported: boolean; importLeads: (files: FileList) => void; clearImportedLeads: () => void; assignArea: string; setAssignArea: (area: string) => void; outcomes: Record<number, string>; setTab: (tab: string) => void; accountName: string; assignedRole: string; assignments: Record<string, number[]>; calledLeadIndexes: number[]; leadAssignmentRep: string; setLeadAssignmentRep: (rep: string) => void; leadAssignmentCount: number; setLeadAssignmentCount: (count: number) => void; assignLeads: () => void; openLead: (index: number) => void }) {
  const isOwner = assignedRole === "Owner";
  const navItems = isOwner ? appNav : assignedRole === "Sales Team Leader" ? appNav.filter((item) => item !== "Team") : appNav.filter((item) => !["Team", "Compensation"].includes(item));
  const [search, setSearch] = useState("");
  const myLeads = assignments[accountName] ?? [];
  const leftToCall = myLeads.filter((index) => !calledLeadIndexes.includes(index));
  const claimed = new Set(Object.values(assignments).flat());
  const areas = [...new Set(leads.map((lead) => lead.area))].sort();
  const unassignedIn = (area: string) => leads.filter((lead, index) => !claimed.has(index) && (area === "All areas" || lead.area === area)).length;
  const unassigned = unassignedIn("All areas");
  const available = unassignedIn(assignArea);
  const assignee: Record<number, string> = {};
  for (const [rep, indexes] of Object.entries(assignments)) for (const index of indexes) assignee[index] = rep;
  const needle = search.trim().toLowerCase();
  const matches = (index: number) => !needle || `${leads[index].name} ${leads[index].address} ${leads[index].phone} ${leads[index].pack} ${assignee[index] ?? "unassigned"}`.toLowerCase().includes(needle);
  const listed = (isOwner ? leads.map((_, index) => index) : myLeads).filter(matches);
  const shown = listed.slice(0, 200);
  return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><Navigation items={navItems} active="Leads" go={setTab} /><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><SignOutButton /></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">{isOwner ? "LEAD DISTRIBUTION" : "MY LEAD QUEUE"}</p><h1>Leads.</h1><p className="subtitle">{isOwner ? `${unassigned} unassigned leads available.` : `${leftToCall.length} lead${leftToCall.length === 1 ? "" : "s"} left to call.`}</p></div></header>{isOwner && <section className="panel lead-assignment"><div><p className="eyebrow">ASSIGN LEADS</p><h2>Distribute the available queue.</h2><p>Assign a set number of unclaimed leads to each rep.</p></div><div className="assignment-controls"><RepSearchPicker reps={reps} value={leadAssignmentRep} onChange={setLeadAssignmentRep} />{areas.length > 1 && <label>Area<select value={assignArea} onChange={(event) => setAssignArea(event.target.value)}><option>All areas</option>{areas.map((area) => <option key={area}>{area}</option>)}</select></label>}<label>Lead amount<input type="number" min="1" max={Math.max(1, available)} value={leadAssignmentCount} onChange={(event) => setLeadAssignmentCount(Math.max(1, Number(event.target.value)))} /></label><button className="new-lead" disabled={!available || !leadAssignmentRep} onClick={assignLeads}>Assign leads</button></div><div className="lead-import"><div><b>{live ? `${leads.length.toLocaleString()} leads in your private database` : leadsImported ? `${leads.length.toLocaleString()} imported leads` : "Showing demo leads"}</b><span>{live ? `${available.toLocaleString()} unassigned in ${assignArea === "All areas" ? "all areas" : assignArea}. Only owners can see this full list. Importing a file again updates leads that are already here.` : leadsImported ? `${available.toLocaleString()} unassigned in ${assignArea === "All areas" ? "all areas" : assignArea}. Saved in this browser only.` : "Import a CSV lead list, such as a file from private-leads, to replace them."}</span></div><label className="import-button">Import CSV<input type="file" accept=".csv,text/csv" multiple onChange={(event) => { if (event.target.files?.length) importLeads(event.target.files); event.target.value = ""; }} /></label>{leadsImported && !live && <button className="plain-button" onClick={clearImportedLeads}>Back to demo leads</button>}</div><div className="assignment-summary">{reps.map((rep) => <span key={rep}><b>{rep}</b>{assignments[rep]?.length ?? 0} assigned</span>)}</div></section>}<section className="panel"><div className="panel-title"><div><p className="eyebrow">{isOwner ? "ALL LEADS" : "ASSIGNED TO YOU"}</p><h2>{isOwner ? `${leads.length.toLocaleString()} active leads` : `${myLeads.length.toLocaleString()} assigned leads`}</h2></div><input className="lead-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={isOwner ? "Search name, address, phone, area or rep" : "Search your leads"} aria-label="Search leads" />{!isOwner && <span className="lead-count-chip">{leftToCall.length} left to call</span>}</div><div className="lead-list">{shown.map((index) => { const lead = leads[index]; const status = outcomes[index] ?? (calledLeadIndexes.includes(index) ? "Called" : "Ready"); return <button className="lead-row" onClick={() => openLead(index)} key={index}><div className="avatar blue">{lead.name.split(" ").map((name) => name[0]).join("")}</div><div className="lead-person"><strong>{lead.name}</strong><span>{lead.place}{lead.phone ? ` · ${lead.phone}` : " · No phone yet"}{isOwner && ` · ${assignee[index] ?? "Unassigned"}`}</span></div><span className="pack-pill">{lead.pack}</span><span className="score">{lead.score}</span><span className={`status ${["Ready", "Installed"].includes(status) ? "ready" : ""}`}>{status}</span><span>›</span></button>; })}{listed.length > shown.length && <p className="lead-list-more">Showing the first 200 of {listed.length.toLocaleString()} leads. Search to find a specific one.</p>}{needle && !listed.length && <p className="lead-list-more">No leads match “{search}”.</p>}{!isOwner && !myLeads.length && <div className="empty-calendar"><span>○</span><p>You have no assigned leads yet. Your Owner will add leads to your queue.</p></div>}</div></section></section></main>;
}

const noLead: Lead = { name: "No leads yet", place: "", phone: "", address: "", pack: "No leads", score: 0, status: "", time: "", area: "" };

const demoRepNames = ["Roniel", "Marcus Lee", "Nia Hart", "Alex Morgan", "Reese Nguyen"];

const allReps = ["Marcus Lee", "Nia Hart", "Alex Morgan", "Reese Nguyen", "Jordan Blake", "Cameron Ross", "Taylor James", "Morgan Hill", "Casey Rivers", "Sam Carter", "Jamie Grant", "Drew Adams", "Roniel"];

function RepAssignment({ managedTeams, setManagedTeams, assignmentRep, setAssignmentRep, assignmentTeam, setAssignmentTeam, onRepAssigned }: {
  managedTeams: { id: string; name: string; reps: string[] }[];
  setManagedTeams: React.Dispatch<React.SetStateAction<{ id: string; name: string; reps: string[] }[]>>;
  assignmentRep: string;
  setAssignmentRep: (rep: string) => void;
  assignmentTeam: string;
  setAssignmentTeam: (team: string) => void;
  onRepAssigned: (message: string) => void;
}) {
  const assignRepToTeam = () => {
    const target = managedTeams.find((team) => team.id === assignmentTeam);
    if (!assignmentRep || !target) return;
    if (target.reps.includes(assignmentRep)) { onRepAssigned(`${assignmentRep} is already on ${target.name}`); return; }
    const previous = managedTeams.find((team) => team.reps.includes(assignmentRep));
    setManagedTeams((teams) => teams.map((team) => ({ ...team, reps: team.id === assignmentTeam ? [...team.reps.filter((rep) => rep !== assignmentRep), assignmentRep] : team.reps.filter((rep) => rep !== assignmentRep) })));
    onRepAssigned(`${assignmentRep} assigned to ${target.name}${previous ? ` (moved from ${previous.name})` : ""}`);
  };
  return <div className="team-manager-controls"><RepSearchPicker reps={allReps} value={assignmentRep} onChange={setAssignmentRep} label="Rep" /><label>Team<select value={assignmentTeam} onChange={(event) => setAssignmentTeam(event.target.value)}>{managedTeams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}</select></label><button className="new-lead" disabled={!assignmentRep} onClick={assignRepToTeam}>Assign rep</button></div>;
}

function InstallLeaderboardView({ setTab, accountName, assignedRole, managedTeams, setManagedTeams, submittedOrders }: { setTab: (tab: string) => void; accountName: string; assignedRole: string; managedTeams: { id: string; name: string; reps: string[] }[]; setManagedTeams: React.Dispatch<React.SetStateAction<{ id: string; name: string; reps: string[] }[]>>; submittedOrders: Order[] }) {
  const isOwner = assignedRole === "Owner";
  const navItems = isOwner ? appNav : assignedRole === "Sales Team Leader" ? appNav.filter((item) => item !== "Team") : appNav.filter((item) => !["Team", "Compensation"].includes(item));
  // Count each rep's orders by their current status: "Installed" is a completed install, "Pending Install" is a scheduled one.
  const countOrders = (rep: string, status: string) => submittedOrders.filter((order) => order.rep === rep && order.status === status).length;
  const byRank = (a: { installs: number; scheduled: number }, b: { installs: number; scheduled: number }) => b.installs - a.installs || b.scheduled - a.scheduled;
  const individualRankings = allReps.map((name) => ({ name, installs: countOrders(name, "Installed"), scheduled: countOrders(name, "Pending Install"), team: managedTeams.find((team) => team.reps.includes(name))?.name ?? "Unassigned" })).sort(byRank);
  const repStats = Object.fromEntries(individualRankings.map((rep) => [rep.name, rep]));
  const teamRankings = managedTeams.map((team) => ({ ...team, installs: team.reps.reduce((sum, rep) => sum + (repStats[rep]?.installs ?? 0), 0), scheduled: team.reps.reduce((sum, rep) => sum + (repStats[rep]?.scheduled ?? 0), 0) })).sort(byRank);
  const totalInstalls = individualRankings.reduce((sum, rep) => sum + rep.installs, 0);
  const totalScheduled = individualRankings.reduce((sum, rep) => sum + rep.scheduled, 0);
  return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><Navigation items={navItems} active="Leaderboard" go={setTab} /><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><SignOutButton /></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">INSTALLS</p><h1>Leaderboard.</h1><p className="subtitle">Ranked by completed installs, with scheduled installs alongside.</p></div></header><section className="agent-total"><div><p className="eyebrow">AGENT · ALL TEAMS</p><h2>{totalInstalls} completed installs · {totalScheduled} scheduled</h2><p>{allReps.length} reps across {managedTeams.length} teams.</p></div><span>COMPLETED<br/><b>+ SCHEDULED</b></span></section>{isOwner && <section className="panel team-manager"><div><p className="eyebrow">TEAM SETUP</p><h2>Rename teams.</h2></div><div className="editable-team-list">{managedTeams.map((team) => <div key={team.id}><input aria-label={`${team.name} name`} value={team.name} onChange={(event) => setManagedTeams((items) => items.map((item) => item.id === team.id ? { ...item, name: event.target.value } : item))} /><span>{team.reps.length} reps</span><p className="team-rep-names">{team.reps.length ? team.reps.join(", ") : "No reps yet"}</p></div>)}</div></section>}<section className="leaderboard-layout"><article className="panel"><div className="panel-title"><div><p className="eyebrow">TEAMS</p><h2>Top 3 teams.</h2></div></div><div className="install-team-head"><span>Rank</span><span>Team</span><span>Reps</span><span>Scheduled</span><span>Installs</span></div>{teamRankings.slice(0, 3).map((team, index) => <div className="install-team-row" key={team.id}><span className="rank">{String(index + 1).padStart(2, "0")}</span><span className="team-rank-badge">{team.name[0]}</span><strong>{team.name}</strong><span>{team.reps.length} reps</span><span className="scheduled-count">{team.scheduled}</span><b>{team.installs}</b></div>)}</article><article className="panel"><div className="panel-title"><div><p className="eyebrow">INDIVIDUAL REPS</p><h2>Top 5 reps.</h2></div></div><div className="install-rank-head"><span>Rank</span><span>Rep</span><span>Team</span><span>Scheduled</span><span>Installs</span></div>{individualRankings.slice(0, 5).map((rep, index) => <div className="install-rank-row" key={rep.name}><span className="rank">{String(index + 1).padStart(2, "0")}</span><div className="avatar blue">{rep.name.split(" ").map((part) => part[0]).join("")}</div><strong>{rep.name}</strong><span>{rep.team}</span><span className="scheduled-count">{rep.scheduled}</span><b>{rep.installs}</b></div>)}</article></section></section></main>;
}

function OperationsView({ repAssignment, accounts, setTab, accountName, assignedRole, submittedOrders, updateStatus, leadHistory, notifications, show }: { repAssignment: React.ReactNode; accounts: React.ReactNode; setTab: (tab: string) => void; accountName: string; assignedRole: string; submittedOrders: Order[]; updateStatus: (id: string, status: Order["status"], date?: string) => void; leadHistory: string[]; notifications: string[]; show: (message: string) => void }) {
  const isOwner = assignedRole === "Owner";
  const navItems = isOwner ? appNav : assignedRole === "Sales Team Leader" ? appNav.filter((item) => item !== "Team") : appNav.filter((item) => !["Team", "Compensation"].includes(item));
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [rescheduling, setRescheduling] = useState<string | null>(null);
  const orders = submittedOrders.filter((order) => isOwner || order.rep === accountName).filter((order) => (statusFilter === "All" || order.status === statusFilter) && `${order.customer} ${order.rep} ${order.id}`.toLowerCase().includes(search.toLowerCase()));
  return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><Navigation items={navItems} active="Operations" go={setTab} /><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><SignOutButton /></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">OPERATIONS CENTER</p><h1>Workflow tools.</h1><p className="subtitle">Track fulfillment, assignments, and team activity.</p></div>{isOwner && <button className="new-lead" onClick={() => show("Payroll report exported — demo mode")}>Export payroll report</button>}</header>
    {isOwner && <section className="panel team-manager">
      <div><p className="eyebrow">TEAM SETUP</p><h2>Assign a rep to a team</h2></div>
      {repAssignment}
    </section>}
    {isOwner && accounts}
    <section className="operations-grid"><article className="panel"><div className="panel-title"><div><p className="eyebrow">INSTALL WORKFLOW</p><h2>Order status control.</h2></div></div><div className="operation-filters"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search customer, rep, or order" /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All</option>{orderStatuses.map((status) => <option key={status}>{status}</option>)}</select></div>{orders.map((order) => <div className="operation-order" key={order.id}><div><strong>{order.customer}</strong><small>{order.id} · {order.rep}</small></div><span>{order.packageName}</span>{isOwner ? rescheduling === order.id ? (
      <form style={{ gridColumn: "1 / -1", display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }} onSubmit={(event) => {
        event.preventDefault();
        const date = String(new FormData(event.currentTarget).get("date"));
        updateStatus(order.id, "Pending Install", date);
        setRescheduling(null);
        show(`${order.id} rescheduled for ${shortDay(date)}`);
      }}>
        <label>New install date<input type="date" name="date" min={todayKey()} required /></label>
        <button className="new-lead" type="submit">Save date</button>
        <button type="button" className="plain-button" onClick={() => setRescheduling(null)}>Cancel</button>
      </form>
    ) : (
      <select aria-label={`Status for ${order.id}`} value={order.status} onChange={(event) => {
        const status = event.target.value as Order["status"];
        if (status === "Pending Install") return setRescheduling(order.id);
        updateStatus(order.id, status);
        show(`${order.id} updated to ${status}`);
      }}>{orderStatuses.map((status) => <option key={status}>{status}</option>)}</select>
    ) : <span className={order.status === "Installed" ? "status ready" : "status"}>{order.status}</span>}</div>)}{!orders.length && <div className="empty-calendar"><span>○</span><p>{submittedOrders.length ? "No orders match these filters." : "Submitted orders will appear here."}</p></div>}</article><article className="panel"><div className="panel-title"><div><p className="eyebrow">NOTIFICATIONS</p><h2>Recent activity.</h2></div></div><div className="activity-list">{notifications.map((item, index) => <p key={`${item}-${index}`}><i/> {item}</p>)}</div><div className="panel-title operations-history-title"><div><p className="eyebrow">LEAD ASSIGNMENT HISTORY</p><h2>Latest changes.</h2></div></div><div className="activity-list">{leadHistory.length ? leadHistory.map((item, index) => <p key={`${item}-${index}`}><i/> {item}</p>) : <p className="muted-activity">No lead assignments yet.</p>}</div></article></section></section></main>;
}

function SplitCalendarView({ leads, setTab, nav, accountName, assignedRole, appointments, submittedOrders, calendarMode, setCalendarMode }: { leads: Lead[];  setTab: (tab: string) => void; nav: string[]; accountName: string; assignedRole: string; appointments: { leadIndex: number; date: string; time: string }[]; submittedOrders: Order[]; calendarMode: "appointments" | "installs"; setCalendarMode: (mode: "appointments" | "installs") => void }) {
  const currentDate = new Date();
  const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
  const monthDays = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const calendarCells = Array.from({ length: Math.ceil((monthStart.getDay() + monthDays) / 7) * 7 }, (_, index) => index - monthStart.getDay() + 1);
  const monthTitle = currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const todayKey = currentDate.toISOString().slice(0, 10);
  const installItems = submittedOrders.filter((order) => order.status === "Pending Install").map((order) => ({ name: order.customer, date: fromKey(order.installDate), time: "Scheduled", detail: `${order.packageName} · ${order.id}` })).filter((item) => !Number.isNaN(item.date.getTime()));
  const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const activeItems = calendarMode === "appointments" ? appointments.map((appointment) => ({ name: leads[appointment.leadIndex].name, date: new Date(`${appointment.date}T12:00:00`), time: appointment.time, detail: leads[appointment.leadIndex].address })) : installItems;
  const title = calendarMode === "appointments" ? "Appointments" : "Scheduled installs";
  return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><Navigation items={nav} active="Calendar" go={setTab} /><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><SignOutButton /></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">LIVE CALENDAR</p><h1>{title}.</h1><p className="subtitle">{calendarMode === "appointments" ? "Follow-ups booked from the Dialer." : "Install dates created from submitted orders."}</p></div></header><section className="calendar-switch"><button className={calendarMode === "appointments" ? "selected" : ""} onClick={() => setCalendarMode("appointments")}><i>◷</i><span>Appointments</span></button><button className={calendarMode === "installs" ? "selected" : ""} onClick={() => setCalendarMode("installs")}><i>⌂</i><span>Scheduled installs</span></button></section><section className="calendar-layout"><article className="panel calendar-month"><div className="month-title"><span/><h2>{monthTitle}</h2><span/></div><div className="weekday-row">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((day) => <span key={day}>{day}</span>)}</div><div className="month-grid">{calendarCells.map((day, index) => { const cellKey = day > 0 && day <= monthDays ? `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` : ""; const items = activeItems.filter((item) => dateKey(item.date) === cellKey); return <div key={`${day}-${index}`} className={`day-cell ${cellKey === todayKey ? "today" : ""}`}>{cellKey && <><b>{day}</b><div>{items.map((item) => <span className={calendarMode === "appointments" ? "appointment" : "install"} key={`${item.name}-${item.time}`}>{item.time} · {item.name.split(" ")[0]}</span>)}</div></>}</div>; })}</div></article><aside className="panel day-agenda"><p className="eyebrow">{title.toUpperCase()}</p><h2>{activeItems.length ? `Upcoming ${title.toLowerCase()}` : `No ${title.toLowerCase()} yet.`}</h2>{activeItems.length ? activeItems.sort((a, b) => a.date.getTime() - b.date.getTime()).map((item) => <div className={`agenda-item ${calendarMode === "appointments" ? "appointment-item" : "install-item"}`} key={`${item.name}-${item.time}`}><time>{item.date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}<br/><span>{item.time}</span></time><div><strong>{calendarMode === "appointments" ? "Appointment" : "Install"} · {item.name}</strong><p>{item.detail}</p><small>{calendarMode === "appointments" ? "Booked from Dialer" : "Submitted order"}</small></div></div>) : <div className="empty-calendar"><span>○</span><p>{calendarMode === "appointments" ? "Book an appointment from the Dialer and it will appear here." : "Submit an order with an install date and it will appear here."}</p></div>}</aside></section></section></main>;
}

function CompensationFinanceTeamOverride({ teams, orders, selectedTeam, setSelectedTeam, setTab, accountName, assignedRole }: { teams: { id: string; name: string; reps: string[] }[]; orders: Order[]; selectedTeam: string; setSelectedTeam: (team: string) => void; setTab: (tab: string) => void; accountName: string; assignedRole: string }) {
  const teamsData = teams.map((team) => {
    const leader = team.reps.find((rep) => teamLeaders.includes(rep)) ?? "";
    return { ...team, leader, ...teamCompensation(team.reps, leader, orders) };
  });
  const teamData = teamsData.find((team) => team.name === selectedTeam) ?? teamsData[0];
  const { leader, rows, installs, leaderInstalls, compensationTotal: repPayout, overrideTotal: teamOverride } = teamData;
  const teamMemberInstalls = installs - leaderInstalls;
  const stackTotal = orders.filter((order) => order.status === "Installed" && teamData.reps.includes(order.rep))
    .reduce((sum, order) => sum + stackPayout(order), 0);
  const grossProfit = stackTotal - repPayout - teamOverride;
  const money = (amount: number) => `$${amount.toLocaleString()}`;
  return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><Navigation items={appNav} active="Compensation" go={setTab} /><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><SignOutButton /></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">COMPENSATION VIEW</p><h1>Team override finances.</h1><p className="subtitle">Overrides are based on team-member installs only—not the leader’s own sales.</p></div></header><section className="team-switcher">{teamsData.map((team) => <button key={team.name} className={team.name === teamData.name ? "selected" : ""} onClick={() => setSelectedTeam(team.name)}><span>{team.name}</span><small>{money(team.compensationTotal)} commission</small></button>)}</section><section className="leader-banner"><div><p className="eyebrow">TEAM LEADER · {leader.toUpperCase() || "UNASSIGNED"}</p><h2>{teamMemberInstalls} team-member installs eligible for override</h2><p>The leader’s {leaderInstalls} personal installs are excluded from their team override calculation.</p></div><div><small>TEAM OVERRIDE PAYOUT</small><strong>{money(teamOverride)}</strong><span>{overrideRate ? `${money(overrideRate)} × ${teamMemberInstalls} team installs` : "Override unlocks at 60 team installs"}</span></div></section><section className="finance-kpis"><article><p>Stack payout</p><strong>{money(stackTotal)}</strong><span>Owner payout for this team’s orders</span></article><article><p>Rep compensation paid</p><strong>{money(repPayout)}</strong><span>Personal sales compensation</span></article><article><p>Team override payout</p><strong>{money(teamOverride)}</strong><span>Team-member installs only</span></article><article className="profit-card"><p>AGENT profit</p><strong>{money(grossProfit)}</strong><span>Stack payout less rep payouts and team override</span></article></section><section className="panel rep-comp-table"><div className="panel-title"><div><p className="eyebrow">INDIVIDUAL REP PAYOUTS</p><h2>Completed installs & compensation.</h2></div><span className="table-note">Leader override excludes personal installs</span></div><div className="rep-comp-head"><span>Sales rep</span><span>Completed installs</span><span>Compensation paid</span></div>{rows.map(({ name, installCount, payout: compensation }, index) => <div className="rep-comp-row" key={name}><div><span className="rank">0{index + 1}</span><div className={`avatar ${index === 1 ? "violet" : index === 2 ? "orange" : "blue"}`}>{name.split(" ").map((part) => part[0]).join("")}</div><strong>{name}{name === leader && <small>Team leader · personal installs excluded</small>}</strong></div><b>{installCount}</b><strong>{money(compensation)}</strong></div>)}</section></section></main>;
}

const newMobileSale: MobileSale = { newLines: 1, byodLines: 0, plan: "Simplicity", protectLines: 0, autopay: true };

// Verizon Mobile fields for the computer view's sale form, matching the
// columns ELEVATED records: line types, plan, Mobile Protect and autopay.
function MobileFields({ mobile, onChange }: { mobile: MobileSale; onChange: (mobile: MobileSale) => void }) {
  const lines = mobileLines(mobile);
  const count = (key: "newLines" | "byodLines" | "protectLines", max: number) => (event: { target: { value: string } }) => {
    const value = Math.max(0, Math.min(max, Math.floor(Number(event.target.value) || 0)));
    const next = { ...mobile, [key]: value };
    onChange({ ...next, protectLines: Math.min(next.protectLines, mobileLines(next)) });
  };
  return <>
    <div className="sale-fields"><label>New lines<input type="number" min={0} max={10} value={mobile.newLines} onChange={count("newLines", 10)} /></label><label>Own-device (BYOD) lines<input type="number" min={0} max={10} value={mobile.byodLines} onChange={count("byodLines", 10)} /></label></div>
    <div className="sale-fields"><label>Plan<select value={mobile.plan} onChange={(event) => onChange({ ...mobile, plan: event.target.value as MobileSale["plan"] })}>{mobilePlans.map((plan) => <option key={plan}>{plan}</option>)}</select></label><label>Mobile Protect lines<input type="number" min={0} max={lines} value={mobile.protectLines} onChange={count("protectLines", lines)} /></label></div>
    <div className="add-on-grid"><label className="wifi-choice"><input type="checkbox" checked={mobile.autopay} onChange={(event) => onChange({ ...mobile, autopay: event.target.checked })} /><span><b>Autopay</b><small>Customer enrolled</small></span></label><p className="sale-mobile-pay">{lines ? `${lines} line${lines === 1 ? "" : "s"} · rep pay $${mobile.newLines * mobileRepPay.new + mobile.byodLines * mobileRepPay.byod}` : "Add at least one line"}</p></div>
  </>;
}

export default function Home() {
  const isPhone = useIsPhone();
  const [tab, setTab] = useState("Dashboard");
  const [dialing, setDialing] = useState(false);
  const [notice, setNotice] = useState("");
  const [pack, setPack] = useState("Meta Hot Leads");
  const [importedLeads, setImportedLeads] = useState<Lead[] | null>(() => loadSavedLeads());
  const leads = importedLeads ?? demoLeads;
  const [assignArea, setAssignArea] = useState("All areas");
  const [leadIndex, setLeadIndex] = useState(0);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  // "demo" uses the built-in demo accounts; "live" uses real accounts and leads from the private database.
  const [authMode, setAuthMode] = useState<"checking" | "demo" | "live" | "setup">("checking");
  const live = authMode === "live";
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [me, setMe] = useState<Account | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [setupCode, setSetupCode] = useState("");
  const [setupName, setSetupName] = useState("");
  const [ownerAllTeams, setOwnerAllTeams] = useState(true);
  const [selectedTeam, setSelectedTeam] = useState("Team Alpha");
  const [assignedRole, setAssignedRole] = useState("Owner");
  const [accountName, setAccountName] = useState("Agent");
  const [calledLeadIndexes, setCalledLeadIndexes] = useState<number[]>([]);
  const [saleFormOpen, setSaleFormOpen] = useState(false);
  const [saleLeadIndex, setSaleLeadIndex] = useState(0);
  const [salePackage, setSalePackage] = useState("1 Gig");
  const [saleProduct, setSaleProduct] = useState<"fiber" | "mobile">("fiber");
  const [saleMobile, setSaleMobile] = useState<MobileSale>(newMobileSale);
  const [saleWifi, setSaleWifi] = useState(false);
  const [saleSecurity, setSaleSecurity] = useState(false);
  const [installDate, setInstallDate] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [submittedOrders, setSubmittedOrders] = useState<Order[]>([]);
  const [appointments, setAppointments] = useState<{ leadIndex: number; date: string; time: string }[]>([]);
  const [leadOutcomes, setLeadOutcomes] = useState<Record<number, { value: string; at: number }>>({});
  const [callsMade, setCallsMade] = useState<Record<string, number>>({});
  const [appointmentFormOpen, setAppointmentFormOpen] = useState(false);
  const [appointmentDate, setAppointmentDate] = useState(new Date().toISOString().slice(0, 10));
  const [appointmentTime, setAppointmentTime] = useState("10:00");
  const [calendarMode, setCalendarMode] = useState<"appointments" | "installs">("appointments");
  const [leadAssignments, setLeadAssignments] = useState<Record<string, number[]>>(() => importedLeads ? { Roniel: [], "Marcus Lee": [], "Nia Hart": [], "Alex Morgan": [], "Reese Nguyen": [] } : { Roniel: [3, 1, 2, 4], "Marcus Lee": [5, 6], "Nia Hart": [], "Alex Morgan": [], "Reese Nguyen": [] });
  const [leadAssignmentRep, setLeadAssignmentRep] = useState("Roniel");
  const [leadAssignmentCount, setLeadAssignmentCount] = useState(1);
  const [managedTeams, setManagedTeams] = useState<{ id: string; name: string; reps: string[] }[]>(() => {
    const defaults = [{ id: "alpha", name: "Team Alpha", reps: ["Marcus Lee", "Nia Hart", "Alex Morgan", "Reese Nguyen"] }, { id: "elite", name: "Team Elite", reps: ["Jordan Blake", "Cameron Ross", "Taylor James", "Morgan Hill"] }, { id: "apex", name: "Team Apex", reps: ["Casey Rivers", "Sam Carter", "Jamie Grant", "Drew Adams"] }];
    if (typeof window === "undefined") return defaults;
    try { const saved = window.localStorage.getItem("agent-dial-teams"); return saved ? JSON.parse(saved) : defaults; } catch { return defaults; }
  });
  useEffect(() => { window.localStorage.setItem("agent-dial-teams", JSON.stringify(managedTeams)); }, [managedTeams]);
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
  const trackedLeads = leads.map((lead, index) => ({ ...lead, status: outcomes[index] ?? lead.status }));
  const [leadHistory, setLeadHistory] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<string[]>(["Operations workspace is ready."]);
  const currentLead = leads[leadIndex] ?? noLead;
  const isOwner = assignedRole === "Owner";
  const isTeamLeader = assignedRole === "Sales Team Leader";
  const hour = new Date().getHours();
  const greetingPeriod = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const canViewCompensation = isOwner || isTeamLeader;
  const nav = isOwner ? appNav : isTeamLeader ? appNav.filter((item) => item !== "Team") : appNav.filter((item) => !["Team", "Compensation"].includes(item));
  const show = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(""), 2400); };
  const dialsToday = callsMade[accountName] ?? 0;
  const dailyPacePercent = `${Math.min(100, Math.round((dialsToday / dailyDialTarget) * 100))}%`;
  const countCall = () => setCallsMade((counts) => ({ ...counts, [accountName]: (counts[accountName] ?? 0) + 1 }));
  const markCalled = (called: number) => setCalledLeadIndexes((items) => [called, ...items.filter((index) => index !== called)]);
  const rememberCall = () => markCalled(leadIndex);
  const logOutcome = (lead: number, outcome: string) => {
    const at = Date.now();
    setLeadOutcomes((items) => ({ ...items, [lead]: { value: outcome, at } }));
  };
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
    markCalled(sale.leadIndex);
    setSaleFormOpen(false);
    setTab("Orders");
    show(`Order ${id} submitted for ${customer.name}`);
    // Every sale also goes to ELEVATED, the one sales record for both teams.
    void sendToElevated(elevatedOrder(sale, customer, accountName, submissionId)).then(({ state, problems }) => {
      setSubmittedOrders((orders) => orders.map((order) => order.submissionId === submissionId ? { ...order, elevated: state } : order));
      show(`Order ${id} ${elevatedMessage[state]}${problems?.length ? `: ${problems[0]}` : ""}`);
    });
    return "";
  };
  const signOut = () => {
    if (live) {
      void signOutLive();
      synced.current = null;
      setMe(null); setAccounts([]); setImportedLeads(null); setLeadAssignments({}); setLeadIds([]);
      setSubmittedOrders([]); setAppointments([]); setCallsMade({});
      setCalledLeadIndexes([]); setLeadOutcomes({}); setLeadIndex(0);
    }
    setIsAuthenticated(false); setUsername(""); setPassword(""); setLoginError(""); setNotice(""); setTab("Dashboard");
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
    setMe(user); setAssignedRole(user.role); setAccountName(user.displayName);
    synced.current = null;
    setImportedLeads([]); setLeadAssignments({}); setCalledLeadIndexes([]); setLeadOutcomes({}); setLeadIndex(0); setAssignArea("All areas");
    setSubmittedOrders([]); setAppointments([]); setCallsMade({});
    setIsAuthenticated(true);
    loadLive(user).catch((error) => show(error instanceof Error ? error.message : "Couldn’t load leads."));
  };
  useEffect(() => {
    let cancelled = false;
    getSession().then((session) => {
      if (cancelled) return;
      if (!session.configured) { setAuthMode("demo"); return; }
      setAuthMode(session.needsSetup ? "setup" : "live");
      if (session.user) enterLive(session.user);
    }).catch((error) => { if (!cancelled) { setAuthMode("live"); setLoginError(error.message); } });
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
  const openSaleSubmission = () => {
    rememberCall();
    setSaleLeadIndex(leadIndex);
    setSalePackage("1 Gig");
    setSaleProduct("fiber");
    setSaleMobile(newMobileSale);
    setSaleWifi(false);
    setSaleSecurity(false);
    setInstallDate("");
    setOrderNumber("");
    setSaleFormOpen(true);
  };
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
  };  // Imported lead lists replace the demo leads. Lead positions change, so old assignments and call marks are cleared.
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

  const saleContactIndexes = [leadIndex, ...calledLeadIndexes.filter((index) => index !== leadIndex)];
  const metrics = [["Dials today", String(dialsToday), "0%", "→"], ["Conversations", "0", "0% connect", "→"], ["Pending installs", String(pending.length), `${pending.filter((order) => order.installDate === todayKey()).length} today`, "→"], ["Potential commission", "$0", "0 installs", "→"]];

  useEffect(() => {
    if (tab !== "Calendar") return;
    const appointments = Array.from(document.querySelectorAll<HTMLElement>(".agenda-item.appointment-item"));
    const handlers = appointments.map((item, index) => {
      const handler = () => { setLeadIndex(index === 0 ? 4 : 0); setTab("Dialer"); };
      item.addEventListener("click", handler);
      item.style.cursor = "pointer";
      item.setAttribute("role", "button");
      item.setAttribute("title", "Open customer in dialer");
      return [item, handler] as const;
    });
    return () => handlers.forEach(([item, handler]) => item.removeEventListener("click", handler));
  }, [tab]);

  if (!isAuthenticated) {
    const signIn = (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (authMode === "checking" || signingIn) return;
      if (authMode === "live") {
        setSigningIn(true);
        signInLive(username, password).then(({ user }) => { setPassword(""); enterLive(user); })
          .catch((error) => setLoginError(error instanceof Error ? error.message : "Sign-in failed."))
          .finally(() => setSigningIn(false));
        return;
      }
      if (username === "Agent" && password === "000") {
        setAssignedRole("Owner");
        setAccountName("Agent");
        setIsAuthenticated(true);
        return;
      }
      if (username.toLowerCase() === "roniel" && password === "000") {
        setAssignedRole("Sales Rep");
        setAccountName("Roniel");
        setIsAuthenticated(true);
        return;
      }
      if (username.toLowerCase() === "marcus" && password === "000") {
        setAssignedRole("Sales Team Leader");
        setAccountName("Marcus Lee");
        setSelectedTeam("Team Alpha");
        setIsAuthenticated(true);
        return;
      }
      setLoginError("Those details don’t match the demo account.");
    };
    const setUpOwner = (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setSigningIn(true);
      createOwner({ code: setupCode, displayName: setupName, username, password })
        .then(({ user }) => { setPassword(""); setSetupCode(""); setAuthMode("live"); enterLive(user); })
        .catch((error) => setLoginError(error instanceof Error ? error.message : "Setup failed."))
        .finally(() => setSigningIn(false));
    };
    return <main className="login-page"><section className="login-panel"><div className="login-brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="login-copy"><p className="eyebrow">AGENT DIAL</p><h1>Welcome back.</h1><p>Sign in to your operations workspace.</p></div>{authMode === "setup" ? <form onSubmit={setUpOwner}><p className="setup-note">First-time setup: create the owner account. You need the setup code you saved in Vercel.</p><label>Setup code<input type="password" autoComplete="off" value={setupCode} onChange={(event) => { setSetupCode(event.target.value); setLoginError(""); }} /></label><label>Your name<input value={setupName} onChange={(event) => setSetupName(event.target.value)} placeholder="Adam" /></label><label>Username<input autoComplete="username" value={username} onChange={(event) => { setUsername(event.target.value); setLoginError(""); }} placeholder="Choose a username" /></label><label>Password<input autoComplete="new-password" type="password" value={password} onChange={(event) => { setPassword(event.target.value); setLoginError(""); }} placeholder="At least 8 characters" /></label>{loginError && <p className="login-error">{loginError}</p>}<button type="submit" disabled={signingIn}>Create owner account →</button></form> : <form onSubmit={signIn}><label>Username<input autoComplete="username" value={username} onChange={(event) => { setUsername(event.target.value); setLoginError(""); }} placeholder="Enter username" /></label><label>Password<input autoComplete="current-password" type="password" value={password} onChange={(event) => { setPassword(event.target.value); setLoginError(""); }} placeholder="Enter password" /></label>{loginError && <p className="login-error">{loginError}</p>}<button type="submit" disabled={authMode === "checking" || signingIn}>{signingIn ? "Signing in…" : "Sign in to AGENT Dial →"}</button></form>}{authMode === "demo" && <p className="demo-note">Demo admin: <b>Agent</b> / <b>000</b><br/>Demo Sales Rep: <b>roniel</b> / <b>000</b><br/>Demo Team Leader: <b>marcus</b> / <b>000</b></p>}</section><aside className="login-art"><div className="art-grid"/><div className="art-copy"><p className="eyebrow">ONE PLATFORM. ONE PACE.</p><h2>Every lead,<br/>moving forward.</h2><p>Dial, schedule, install, and grow—all from the AGENT command center.</p></div></aside></main>;
  }

  const repAssignment = isOwner && <RepAssignment managedTeams={managedTeams} setManagedTeams={setManagedTeams}
    assignmentRep={teamAssignmentRep} setAssignmentRep={setTeamAssignmentRep} assignmentTeam={teamAssignmentTarget} setAssignmentTeam={setTeamAssignmentTarget} onRepAssigned={(message) => { show(message); setNotifications((items) => [message, ...items]); }} />;

  const renderTab = () => {
  if (tab === "Operations") {
    return <><OperationsView repAssignment={repAssignment} accounts={live && me ? <AccountsPanel accounts={accounts} me={me.username} reload={() => loadLive(me)} show={show} /> : null} setTab={setTab} accountName={accountName} assignedRole={assignedRole} submittedOrders={submittedOrders} updateStatus={updateStatus} leadHistory={leadHistory} notifications={notifications} show={show} />{notice && <div className="toast">✓ {notice}</div>}</>;
  }

  if (tab === "Leads") {
    return <><LeadsView leads={leads} reps={live ? accounts.filter((account) => account.role !== "Owner").map((account) => account.displayName) : demoRepNames} live={live} leadsImported={importedLeads !== null} importLeads={importLeads} clearImportedLeads={clearImportedLeads} assignArea={assignArea} setAssignArea={setAssignArea} outcomes={outcomes} setTab={setTab} accountName={accountName} assignedRole={assignedRole} assignments={leadAssignments} calledLeadIndexes={calledLeadIndexes} leadAssignmentRep={leadAssignmentRep} setLeadAssignmentRep={setLeadAssignmentRep} leadAssignmentCount={leadAssignmentCount} setLeadAssignmentCount={setLeadAssignmentCount} assignLeads={assignLeads} openLead={(index) => { setLeadIndex(index); setTab("Dialer"); }} />{notice && <div className="toast">✓ {notice}</div>}</>;
  }

  if (tab === "Calendar") {
    return <SplitCalendarView leads={leads} setTab={setTab} nav={nav} accountName={accountName} assignedRole={assignedRole} appointments={appointments} submittedOrders={submittedOrders} calendarMode={calendarMode} setCalendarMode={setCalendarMode} />;
  }

  if (tab === "Calendar") {
    const currentDate = new Date();
    const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const monthDays = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
    const calendarCells = Array.from({ length: Math.ceil((monthStart.getDay() + monthDays) / 7) * 7 }, (_, index) => index - monthStart.getDay() + 1);
    const monthTitle = currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const todayKey = currentDate.toISOString().slice(0, 10);
    return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><Navigation items={nav} active="Calendar" go={setTab} /><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><SignOutButton /></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">LIVE CALENDAR</p><h1>Appointments.</h1><p className="subtitle">A clean calendar for {monthTitle}.</p></div></header><section className="calendar-layout"><article className="panel calendar-month"><div className="month-title"><span/><h2>{monthTitle}</h2><span/></div><div className="weekday-row">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((day) => <span key={day}>{day}</span>)}</div><div className="month-grid">{calendarCells.map((day, index) => { const dateKey = day > 0 && day <= monthDays ? `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` : ""; const dayAppointments = appointments.filter((appointment) => appointment.date === dateKey); return <div key={`${day}-${index}`} className={`day-cell ${dateKey === todayKey ? "today" : ""}`}>{dateKey && <><b>{day}</b><div>{dayAppointments.map((appointment) => <span className="appointment" key={`${appointment.leadIndex}-${appointment.time}`}>{appointment.time} · {leads[appointment.leadIndex].name.split(" ")[0]}</span>)}</div></>}</div>; })}</div></article><aside className="panel day-agenda"><p className="eyebrow">UPCOMING APPOINTMENTS</p><h2>{appointments.length ? "Scheduled visits" : "No appointments yet."}</h2>{appointments.length ? appointments.sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).map((appointment) => <div className="agenda-item appointment-item" key={`${appointment.leadIndex}-${appointment.date}-${appointment.time}`}><time>{new Date(`${appointment.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}<br/><span>{appointment.time}</span></time><div><strong>Appointment · {leads[appointment.leadIndex].name}</strong><p>{leads[appointment.leadIndex].address}</p><small>Booked from Dialer</small></div></div>) : <div className="empty-calendar"><span>○</span><p>Book an appointment from the Dialer and it will appear here.</p></div>}</aside></section></section>{notice && <div className="toast">✓ {notice}</div>}</main>;
  }

  if (tab === "Leaderboard") {
    return <><InstallLeaderboardView setTab={setTab} accountName={accountName} assignedRole={assignedRole} managedTeams={managedTeams} setManagedTeams={setManagedTeams} submittedOrders={submittedOrders} />{notice && <div className="toast">✓ {notice}</div>}</>;
  }

  if (tab === "Team") {
    const selected = managedTeams.find((item) => item.name === selectedTeam) ?? managedTeams[0];
    const showAll = isOwner && ownerAllTeams;
    // Live (not canceled) orders drive every number on this page.
    const liveOrders = submittedOrders.filter((order) => order.status !== "Canceled");
    const ordersFor = (reps: string[]) => liveOrders.filter((order) => reps.includes(order.rep));
    const sumPay = (orders: Order[]) => orders.reduce((sum, order) => sum + sellerPayout(order), 0);
    const installRate = (orders: Order[]) => orders.length ? `${Math.round(orders.filter((order) => order.status === "Installed").length / orders.length * 100)}%` : "0%";
    const viewReps = showAll ? managedTeams.flatMap((team) => team.reps) : selected.reps;
    const viewOrders = showAll ? liveOrders : ordersFor(selected.reps);
    const teamOf = (rep: string) => managedTeams.find((team) => team.reps.includes(rep))?.name ?? "Unassigned";
    const payingOut = sumPay(viewOrders);
    const agentProfit = viewOrders.reduce((sum, order) => sum + orderProfit(order), 0);
    return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><Navigation items={nav} active={tab} go={setTab} /><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><SignOutButton /></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">WEEKLY PERFORMANCE</p><h1>Team performance.</h1><p className="subtitle">{showAll ? "AGENT as a whole: every team added together." : "Compare team outcomes and individual contribution."}</p></div><div className="header-actions"><button className="plain-button" onClick={() => show("Weekly report prepared — demo mode")}>Export report →</button></div></header><section className="team-switcher">{isOwner && <button className={showAll ? "selected" : ""} onClick={() => setOwnerAllTeams(true)}><span>AGENT · All teams</span><small>{formatMoney(sumPay(liveOrders))} commission</small></button>}{managedTeams.map((item) => <button key={item.id} className={!showAll && selected.id === item.id ? "selected" : ""} onClick={() => { setOwnerAllTeams(false); setSelectedTeam(item.name); }}><span>{item.name}</span><small>{formatMoney(sumPay(ordersFor(item.reps)))} commission</small></button>)}</section><section className="team-scorecard"><article><p>Total commission</p><strong>{formatMoney(payingOut)}</strong><span>This week</span></article><article className="team-total"><p>Sold appointments</p><strong>{viewOrders.length}</strong><span>{showAll ? "All teams combined" : "Team total"}</span></article><article><p>Close percent</p><strong>0%</strong><span>Qualified leads → orders</span></article><article><p>Install percent</p><strong>{installRate(viewOrders)}</strong><span>Orders → completed installs</span></article><article><p>Amount of reps</p><strong>{viewReps.length}</strong><span>{showAll ? `Across ${managedTeams.length} teams` : "On this team"}</span></article></section>{showAll && <section className="team-scorecard agent-money"><article><p>Paying out</p><strong>{formatMoney(payingOut)}</strong><span>Owed to reps and leaders</span></article><article className="team-total"><p>AGENT profit</p><strong>{formatMoney(agentProfit)}</strong><span>Stack payout less rep payout</span></article></section>}<section className="panel team-members"><div className="panel-title"><div><p className="eyebrow">{showAll ? "AGENT · ALL TEAMS" : selected.name.toUpperCase()} · INDIVIDUAL PERFORMANCE</p><h2>Who is driving the numbers.</h2></div><button className="plain-button" onClick={() => show("Team filters opened — demo mode")}>This week ⌄</button></div><div className="member-head"><span>Agent</span><span>Commission</span><span>Close %</span><span>Install %</span></div>{viewReps.map((name, index) => <div className="member-row" key={name}><div><span className="rank">{String(index + 1).padStart(2, "0")}</span><div className={`avatar ${index % 3 === 1 ? "violet" : index % 3 === 2 ? "orange" : "blue"}`}>{name.split(" ").map((part) => part[0]).join("")}</div><strong>{name}{showAll && <small className="member-team">{teamOf(name)}</small>}</strong></div><span>{formatMoney(sumPay(ordersFor([name])))}</span><b>0%</b><b>{installRate(ordersFor([name]))}</b></div>)}</section></section>{notice && <div className="toast">✓ {notice}</div>}</main>;
  }

  if (tab === "Orders") {
    return <><OrdersDashboardView setTab={setTab} show={show} submittedOrders={submittedOrders} accountName={accountName} assignedRole={assignedRole} />{notice && <div className="toast">✓ {notice}</div>}</>;
  }

  if (tab === "Compensation" && isTeamLeader) {
    const leaderTeam = managedTeams.find((team) => team.reps.includes(accountName));
    const { rows, installs, leaderInstalls, compensationTotal, overrideTotal } =
      teamCompensation(leaderTeam?.reps ?? [], accountName, submittedOrders);
    const eligibleInstalls = installs - leaderInstalls;
    const money = (amount: number) => `$${amount.toLocaleString()}`;
    return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><Navigation items={nav} active="Compensation" go={setTab} /><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">M</div><div><strong>{accountName}</strong><small>Sales Team Leader</small></div><SignOutButton /></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">TEAM LEADER COMPENSATION</p><h1>{leaderTeam?.name ?? "Unassigned team"} compensation.</h1><p className="subtitle">Team payout and override amounts for your team.</p></div></header><section className="leader-banner"><div><p className="eyebrow">YOUR TEAM OVERRIDE</p><h2>{eligibleInstalls} eligible team installs</h2><p>Your {leaderInstalls} personal installs are excluded from the team override.</p></div><div><small>TOTAL OVERRIDE</small><strong>{money(overrideTotal)}</strong><span>{`${money(overrideRate)} × ${eligibleInstalls} team installs`}</span></div></section><section className="finance-kpis"><article><p>Team installs</p><strong>{installs}</strong><span>Completed installs</span></article><article><p>Team compensation paid</p><strong>{money(compensationTotal)}</strong><span>Rep compensation only</span></article><article><p>Your override rate</p><strong>{money(overrideRate)}</strong><span>Per eligible team install</span></article></section><section className="panel rep-comp-table leader-payouts"><div className="panel-title"><div><p className="eyebrow">TEAM REP COMPENSATION</p><h2>Installs & payouts.</h2></div><span className="table-note">Completed installs only</span></div><div className="rep-comp-head"><span>Sales rep</span><span>Installs</span><span>Rep pay</span><span>Your override</span></div>{rows.map(({ name, installCount, payout, override }, index) => <div className="rep-comp-row" key={name}><div><span className="rank">0{index + 1}</span><div className={`avatar ${index === 1 ? "violet" : index === 2 ? "orange" : "blue"}`}>{name.split(" ").map((part) => part[0]).join("")}</div><strong>{name}{name === accountName && <small>Personal installs excluded</small>}</strong></div><b>{installCount}</b><strong>{money(payout)}</strong><strong>{money(override)}</strong></div>)}</section></section></main>;
  }

  if (tab === "Compensation" && isOwner) {
    return <CompensationFinanceTeamOverride teams={managedTeams} orders={submittedOrders} selectedTeam={selectedTeam} setSelectedTeam={setSelectedTeam} setTab={setTab} accountName={accountName} assignedRole={assignedRole} />;
  }

  if (tab === "Compensation") {
    return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><Navigation items={nav} active={tab} go={setTab} /><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><SignOutButton /></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">COMPENSATION</p><h1>Pay plans.</h1><p className="subtitle">Signed in as {accountName} · {assignedRole}</p></div></header><section className="role-callout"><div><p className="eyebrow">ASSIGNED ROLE</p><h2>{assignedRole}</h2><p>Your completed sale payout is determined by the selected package. Whole Home Wi-Fi does not add to rep or team leader pay.</p></div><span>AGENT DIAL<br/><b>DEMO PLAN</b></span></section><section className="pay-plan-grid">{Object.entries(payPlans).map(([role, tiers]) => <article className="panel pay-plan" key={role}><p className="eyebrow">{role === "Owner" ? "OWNER PLAN" : "SALES REP PLAN"}</p><h2>{role}</h2><div>{tiers.map(([tier, value]) => <span key={tier}><b>{tier}</b><strong>{value}</strong></span>)}</div>{role === "Owner" && <p className="wifi-pay">+ $45 Whole Home Wi-Fi add-on</p>}</article>)}</section></section>{notice && <div className="toast">✓ {notice}</div>}</main>;
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div>
        <div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div>
        <Navigation items={nav} active={tab} go={setTab} />
        <div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><SignOutButton /></div></div>
      </aside>

      <section className="workspace-main">
        <header><div><p className="eyebrow">SATURDAY, OCTOBER 12</p><h1>{tab === "Dashboard" ? `Good ${greetingPeriod}, ${accountName.split(" ")[0]}.` : tab}</h1><p className="subtitle">{tab === "Dashboard" ? `Today’s target is ${dailyDialTarget} dials.` : "Your demo operations workspace."}</p></div><div className="header-actions"><button className="icon-button">⌕</button><button className="icon-button has-dot">♧</button><button className="new-lead" onClick={() => show("Lead intake opened — demo mode")}>+ New lead</button></div></header>

        {tab === "Dashboard" ? <>
        <div className="content-grid">
          <div className="primary-column">
            <section className="metric-grid">{metrics.map(([label, value, trend, arrow]) => <article className="metric-card" key={label}><p>{label}</p><div><strong>{value}</strong><span>{arrow} {trend}</span></div><div className="micro-bars no-activity"><i/><i/><i/><i/><i/><i/><i/></div></article>)}</section>

            <section className="panel pacing"><div className="panel-title"><div><p className="eyebrow">DAILY PACING</p><h2>Keep the momentum.</h2></div><button className="plain-button" onClick={() => show("Daily activity report ready")}>View report →</button></div><div className="pace-row"><div className="ring" style={{ background: `conic-gradient(var(--blue) ${dailyPacePercent}, #e8edf4 0)` }}><b>{dialsToday}</b><span>/ {dailyDialTarget}</span></div><div className="pace-copy"><strong>{Math.max(0, dailyDialTarget - dialsToday)} dials to reach today’s target</strong><p>Start dialing to see your pace for today.</p></div><div className="pace-stat"><strong>0:00</strong><span>avg. talk time</span></div></div><div className="progress"><span style={{ width: dailyPacePercent }}/></div><div className="progress-labels"><span>0</span><span>Target {dailyDialTarget}</span></div></section>
            <section className="panel team-performance"><div><p className="eyebrow">TEAM PERFORMANCE · THIS WEEK</p><h2>$0 in total commission</h2></div><div className="team-kpis"><span><b>0%</b> close percent</span><span><b>0%</b> install percent</span><button className="plain-button" onClick={() => setTab("Team")}>View team →</button></div></section>

            <section className="panel leads-panel"><div className="panel-title"><div><p className="eyebrow">PRIORITY QUEUE</p><h2>Fresh leads, ready now.</h2></div><button className="plain-button" onClick={() => setTab("Leads")}>See all leads →</button></div><div className="lead-list">{trackedLeads.slice(0, 5).map((lead, i) => <button className="lead-row" onClick={() => { setLeadIndex(i); setTab("Dialer"); }} key={lead.name}><div className={`avatar ${i === 1 ? "violet" : i === 2 ? "green" : "blue"}`}>{lead.name.split(" ").map(n => n[0]).join("")}</div><div className="lead-person"><strong>{lead.name}</strong><span>{lead.place} · {lead.time}</span></div><span className="pack-pill">{lead.pack}</span><span className="score">{lead.score}</span><span className={`status ${["Ready", "Installed"].includes(lead.status) ? "ready" : ""}`}>{lead.status}</span><span>›</span></button>)}</div></section>
          </div>

          <aside className="right-column">
            <section className="dialer-card"><div className="dialer-head"><span className="live-dot"/> SIMULATED DIALER <button onClick={() => show("Dialer settings opened")}>⚙</button></div><div className="dialer-lead"><div className="avatar blue large">{currentLead.name.split(" ").map(n => n[0]).join("")}</div><div><p>UP NEXT · {pack.toUpperCase()}</p><h3>{currentLead.name}</h3><span>{currentLead.place}</span></div></div><div className="phone-number">{currentLead.phone}</div><div className="dialer-actions"><button className="skip" onClick={() => { setLeadIndex((leadIndex + 1) % leads.length); show("Lead skipped — next lead loaded"); }}>Skip</button><button className={dialing ? "call active-call" : "call"} onClick={() => { if (!dialing) { rememberCall(); countCall(); } setDialing(!dialing); show(dialing ? "Call ended — outcome saved" : `Calling ${currentLead.name}…`); }}>{dialing ? "End call" : "◌  Start call"}</button></div><div className="call-note"><span>⌁</span><p><b>Address</b><br/>{currentLead.address}</p></div></section>
            <section className="panel appointments"><div className="panel-title"><div><p className="eyebrow">TODAY</p><h2>Appointments</h2></div><button className="plain-button" onClick={() => setTab("Calendar")}>Open calendar →</button></div><div className="appointment"><b>10:30</b><span className="appointment-dot blue-dot"/><div><strong>Site visit · Morgan Reed</strong><p>Appointment calendar</p></div></div><div className="appointment"><b>2:00</b><span className="appointment-dot orange-dot"/><div><strong>Install window · Diaz home</strong><p>Install calendar</p></div></div><button className="add-event" onClick={() => show("Event composer opened — demo mode")}>+ Add event</button></section>
          </aside>
        </div>
        </> : tab === "Leads" ? <section className="page-stack">
          <section className="panel page-toolbar"><div><p className="eyebrow">LIVE LEADS</p><h2>All active conversations.</h2></div><button className="new-lead" onClick={() => show("Lead list refreshed — demo data")}>Refresh leads</button></section>
          <section className="panel"><div className="panel-title"><div><p className="eyebrow">LEADS</p><h2>{leads.length} leads available</h2></div></div><div className="lead-list">{trackedLeads.map((lead, i) => <button className="lead-row" onClick={() => { setLeadIndex(i); setTab("Dialer"); }} key={lead.name}><div className={`avatar ${i === 1 ? "violet" : i === 2 ? "green" : "blue"}`}>{lead.name.split(" ").map(n => n[0]).join("")}</div><div className="lead-person"><strong>{lead.name}</strong><span>{lead.place} · {lead.phone} · {lead.time}</span></div><span className="score">{lead.score}</span><span className={`status ${["Ready", "Installed"].includes(lead.status) ? "ready" : ""}`}>{lead.status}</span><span>›</span></button>)}</div></section>
        </section> : tab === "Dialer" ? <section className="dialer-page">
          <section className="dialer-card focus-dialer"><div className="dialer-head"><span className="live-dot"/> POWER DIALER · READY <button onClick={() => show("Dialer settings opened")}>⚙</button></div><div className="dialer-lead dialer-lead-large"><div className="avatar blue large">{currentLead.name.split(" ").map(n => n[0]).join("")}</div><div><p>LEAD SCORE {currentLead.score} · {currentLead.pack.toUpperCase()}</p><h3>{currentLead.name}</h3><span>{currentLead.place} · Homeowner · Requested quote</span></div></div><div className="contact-details"><div><small>PHONE</small><strong>{currentLead.phone}</strong></div><div><small>ADDRESS</small><strong>{currentLead.address}</strong></div></div><div className="dialer-actions"><button className="skip" onClick={() => { setLeadIndex((leadIndex + 1) % leads.length); show("Lead skipped — next lead loaded"); }}>Skip lead</button><button className={dialing ? "call active-call" : "call"} onClick={() => { if (!dialing) { rememberCall(); countCall(); } setDialing(!dialing); show(dialing ? "Call ended — outcome saved" : `Calling ${currentLead.name}…`); }}>{dialing ? "End call" : "◌  Click to call"}</button></div></section>
          <section className="panel outcome-panel"><p className="eyebrow">AFTER THE CALL</p><h2>Log an outcome</h2><div className="outcome-actions">{["Booked appointment", "Interested", "No answer", "Not qualified"].map(outcome => <button onClick={() => outcome === "Booked appointment" ? setAppointmentFormOpen(true) : (logOutcome(leadIndex, outcome), show(`${outcome} saved for ${currentLead.name}`))} key={outcome}>{outcome}</button>)}</div>{appointmentFormOpen && <div className="appointment-modal"><form onSubmit={(event) => { event.preventDefault(); setAppointments((items) => [...items, { leadIndex, date: appointmentDate, time: appointmentTime }]); logOutcome(leadIndex, "Booked"); setAppointmentFormOpen(false); show(`Appointment booked for ${currentLead.name}`); }}><div><p className="eyebrow">BOOK APPOINTMENT</p><h3>{currentLead.name}</h3></div><label>Date<input type="date" value={appointmentDate} required onChange={(event) => setAppointmentDate(event.target.value)} /></label><label>Time<input type="time" value={appointmentTime} required onChange={(event) => setAppointmentTime(event.target.value)} /></label><div><button type="button" className="cancel-sale" onClick={() => setAppointmentFormOpen(false)}>Cancel</button><button type="submit" className="confirm-sale">Add to calendar</button></div></form></div>}<button className="submit-sale" onClick={openSaleSubmission}>Submit closed sale →</button></section>
        </section> : tab === "Calendar" ? <section className="page-stack"><section className="panel calendar-head"><div><p className="eyebrow">OCTOBER 2024</p><h2>Appointments & installations.</h2></div><button className="new-lead" onClick={() => show("Event composer opened — demo mode")}>+ Add event</button></section><section className="calendar-layout"><article className="panel calendar-month"><div className="month-title"><button onClick={() => show("Previous month — demo mode")}>‹</button><h2>October 2024</h2><button onClick={() => show("Next month — demo mode")}>›</button></div><div className="weekday-row">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(day => <span key={day}>{day}</span>)}</div><div className="month-grid">{calendarDays.map((day, i) => <button key={`${day}-${i}`} className={`day-cell ${day === "12" ? "today" : ""}`} onClick={() => day && show(`${day} October selected`)}>{day && <><b>{day}</b><div>{(calendarEvents[day] || []).map(event => <span className={event.type} key={event.label}>{event.label}</span>)}</div></>}</button>)}</div></article><aside className="panel day-agenda"><p className="eyebrow">SATURDAY, OCTOBER 12</p><h2>Today’s schedule</h2><div className="agenda-item appointment-item"><time>10:30<br/><span>AM</span></time><div><strong>Site visit · Morgan Reed</strong><p>245 Pinehurst Dr · 45 min</p><small>Appointment calendar</small></div></div><div className="agenda-item install-item"><time>2:00<br/><span>PM</span></time><div><strong>Install · Diaz home</strong><p>Crew 3 · Confirmed arrival</p><small>Install calendar</small></div></div><div className="agenda-item appointment-item"><time>4:15<br/><span>PM</span></time><div><strong>Estimate review · Toni King</strong><p>Video call · 30 min</p><small>Appointment calendar</small></div></div><button className="add-event" onClick={() => show("Event composer opened — demo mode")}>+ Add calendar event</button><div className="calendar-legend"><span><i className="blue-dot"/> Appointment</span><span><i className="orange-dot"/> Install</span></div></aside></section></section> : tab === "Orders" ? <section className="page-stack"><section className="panel page-toolbar"><div><p className="eyebrow">FULFILLMENT PIPELINE</p><h2>Orders & install status.</h2></div><button className="plain-button" onClick={() => show("Order export prepared — demo mode")}>Export orders →</button></section><section className="panel order-table"><div className="order-row order-label"><span>Customer</span><span>Order</span><span>Status</span><span>Install</span><span>Value</span></div>{[["Diaz home","AG-10482","Pending Install","Oct 12","$12,480"],["Morgan Reed","AG-10477","Deposit received","Oct 15","$9,960"],["Toni King","AG-10469","Proposal sent","Awaiting","$14,200"]].map(([customer, id, status, date, value]) => <button className="order-row" onClick={() => show(`${id} opened — demo mode`)} key={id}><strong>{customer}</strong><span>{id}</span><span className={status === "Pending Install" ? "status ready" : "status"}>{status}</span><span>{date}</span><b>{value}</b></button>)}</section></section> : <section className="page-stack"><section className="panel page-toolbar"><div><p className="eyebrow">WEEKLY PERFORMANCE</p><h2>Team leaderboard.</h2></div><button className="plain-button" onClick={() => show("Leaderboard period changed to this week")}>This week ⌄</button></section><section className="panel team-board"><div className="team-labels"><span>Rank</span><span>Agent</span><span>Appointments</span><span>Revenue</span><span>Close rate</span></div>{team.map(([rank, name, initial, wins, revenue, rate, color]) => <div className="team-row" key={name}><span className="rank">{rank}</span><div className={`avatar ${color}`}>{initial}</div><strong>{name}</strong><span>{wins}</span><span>{revenue}</span><b>{rate}</b></div>)}</section></section>}
      </section>
      {saleFormOpen && <div className="sale-modal-backdrop"><form className="sale-modal" onSubmit={(event) => { event.preventDefault(); const problem = submitSale({ leadIndex: saleLeadIndex, packageName: salePackage, wifi: saleWifi, security: saleSecurity, installDate, orderNumber, mobile: saleProduct === "mobile" ? saleMobile : undefined }); if (problem) show(problem); }}><div className="sale-modal-heading"><div><p className="eyebrow">CLOSED SALE SUBMISSION</p><h2>Submit a new order.</h2><p>The customer you just called is listed first.</p></div><button type="button" className="close-sale-modal" onClick={() => setSaleFormOpen(false)} aria-label="Close form">×</button></div><label>Customer<select value={saleLeadIndex} onChange={(event) => setSaleLeadIndex(Number(event.target.value))}>{saleContactIndexes.map((index) => <option key={index} value={index}>{leads[index].name} · {leads[index].phone}</option>)}</select></label><div className="sale-contact-card"><strong>{leads[saleLeadIndex].name}</strong><span>{leads[saleLeadIndex].address}</span></div><label>Product<select value={saleProduct} onChange={(event) => setSaleProduct(event.target.value as "fiber" | "mobile")}><option value="fiber">Frontier Fiber</option><option value="mobile">Verizon Mobile</option></select></label>{saleProduct === "fiber" ? <><label>Fiber speed<select value={salePackage} onChange={(event) => setSalePackage(event.target.value)}>{["1 Gig", "2 Gig", "5 Gig", "7 Gig"].map((item) => <option key={item}>{item}</option>)}</select></label><div className="add-on-grid"><label className="wifi-choice"><input type="checkbox" checked={saleWifi} onChange={(event) => setSaleWifi(event.target.checked)} /><span><b>Whole Home Wi-Fi</b><small>{isOwner ? `Owner payout only: +$${ownerWifiPay}` : "Added to the order"}</small></span></label><label className="wifi-choice"><input type="checkbox" checked={saleSecurity} onChange={(event) => setSaleSecurity(event.target.checked)} /><span><b>Wi-Fi Security</b><small>Added to the order</small></span></label></div></> : <MobileFields mobile={saleMobile} onChange={setSaleMobile} />}<div className="sale-fields"><label>Install date<input type="date" value={installDate} required onChange={(event) => setInstallDate(event.target.value)} /></label><label>Order number<input value={orderNumber} onChange={(event) => setOrderNumber(event.target.value)} placeholder="AG-10500" /></label></div><p className="submitting-rep">Submitting sales rep: <b>{accountName}</b></p><div className="sale-modal-actions"><button type="button" className="cancel-sale" onClick={() => setSaleFormOpen(false)}>Cancel</button><button type="submit" className="confirm-sale">Submit order</button></div></form></div>}
      {notice && <div className="toast">✓ {notice}</div>}
    </main>
  );
  };

  if (!isPhone) return <SignOutContext.Provider value={signOut}>{renderTab()}</SignOutContext.Provider>;

  return <SignOutContext.Provider value={signOut}><PhoneApp
    key={accountName}
    tab={tab} setTab={setTab} nav={nav} accountName={accountName} assignedRole={assignedRole}
    leads={leads} assignments={leadAssignments} called={calledLeadIndexes} outcomes={outcomes} dials={dialsToday}
    startCall={(index) => { markCalled(index); countCall(); }} logOutcome={logOutcome}
    appointments={appointments} bookAppointment={(appointment) => setAppointments((items) => [...items, appointment])}
    orders={submittedOrders} submitSale={submitSale}
    calendarMode={calendarMode} setCalendarMode={setCalendarMode}
    teams={managedTeams} setTeams={setManagedTeams} updateStatus={(id, status) => updateStatus(id, status)}
    assignRep={leadAssignmentRep} setAssignRep={setLeadAssignmentRep} assignCount={leadAssignmentCount} setAssignCount={setLeadAssignmentCount} assignLeads={assignLeads}
    show={show} notice={notice} signOut={signOut} fallback={renderTab}
  /></SignOutContext.Provider>;
}
