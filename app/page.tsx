"use client";

import { useEffect, useMemo, useState } from "react";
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
import { PhoneApp, useIsPhone } from "./phone";
import type { NewSale } from "./phone";
import { DAILY_DIAL_TARGET, formatMoney, fromKey, orderProfit, orderWeek, ownerWifiPay, sellerPayout, shortDay, todayKey, weekLabel, weekStart } from "./rules";
import type { Order } from "./rules";
import { leadsFromCsv, loadSavedLeads, saveLeads } from "./lead-import";
import type { Lead } from "./lead-import";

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
const teamsData = [
  { name: "Team Alpha", commission: "$0" },
  { name: "Team Elite", commission: "$0" },
  { name: "Team Apex", commission: "$0" },
];
const payPlans = {
  Owner: [["1 Gig", "$500"], ["2 Gig", "$525"], ["5 Gig", "$550"], ["7 Gig", "$575"]],
  "Sales Rep": [["1 Gig", "$150"], ["2 Gig", "$200"], ["5 Gig", "$250"], ["7 Gig", "$300"]],
};
const teamInstallTotals: Record<string, number> = { "Team Alpha": 0, "Team Elite": 0, "Team Apex": 0 };
const appNav = ["Dashboard", "Leads", "Dialer", "Calendar", "Orders", "Leaderboard", "Operations", "Team", "Compensation"];
const teamFinances: Record<string, { leader: string; reps: [string, number, number][] }> = {
  "Team Alpha": { leader: "Marcus Lee", reps: [["Marcus Lee", 0, 0], ["Nia Hart", 0, 0], ["Alex Morgan", 0, 0], ["Reese Nguyen", 0, 0]] },
  "Team Elite": { leader: "Jordan Blake", reps: [["Jordan Blake", 0, 0], ["Cameron Ross", 0, 0], ["Taylor James", 0, 0], ["Morgan Hill", 0, 0]] },
  "Team Apex": { leader: "Casey Rivers", reps: [["Casey Rivers", 0, 0], ["Sam Carter", 0, 0], ["Jamie Grant", 0, 0], ["Drew Adams", 0, 0]] },
};
const dailyDialTarget = DAILY_DIAL_TARGET;

function OrdersDashboardView({ setTab, show, submittedOrders, statusOverrides, accountName, assignedRole }: { setTab: (tab: string) => void; show: (message: string) => void; submittedOrders: Order[]; statusOverrides: Record<string, string>; accountName: string; assignedRole: string }) {
  const isOwner = assignedRole === "Owner";
  const isTeamLeader = assignedRole === "Sales Team Leader";
  const navItems = isOwner ? appNav : isTeamLeader ? appNav.filter((item) => item !== "Team") : appNav.filter((item) => !["Team", "Compensation"].includes(item));
  const thisWeek = weekStart(todayKey());
  const thisWeekLabel = weekLabel(thisWeek);
  const weekOrders = submittedOrders
    .filter((order) => (isOwner || order.rep === accountName) && orderWeek(order) === thisWeek)
    .map((order) => ({ ...order, status: statusOverrides[order.id] ?? order.status }));
  const payableOrders = weekOrders.filter((order) => order.status !== "Canceled");
  const toBePaidOut = payableOrders.reduce((sum, order) => sum + sellerPayout(order), 0);
  const weekProfit = payableOrders.reduce((sum, order) => sum + orderProfit(order), 0);
  const statusClass = (status: string) => status === "Install scheduled" || status === "Installed" ? "status ready" : "status";
  return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><nav>{navItems.map((item) => <button key={item} className={item === "Orders" ? "active" : ""} onClick={() => setTab(item)}><span>{item === "Dashboard" ? "▦" : item === "Leads" ? "◉" : item === "Dialer" ? "◌" : item === "Calendar" ? "□" : item === "Orders" ? "▤" : item === "Leaderboard" ? "★" : item === "Team" ? "♙" : "◈"}</span>{item}</button>)}</nav><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><span>•••</span></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">THIS WEEK · {thisWeekLabel.toUpperCase()}</p><h1>Orders.</h1><p className="subtitle">{isOwner ? "Every order submitted this week, the commission due, and AGENT profit." : "Orders you submitted this week and the commission you are due."}</p></div></header>
    <section className="payout-total"><div><p className="eyebrow">{isOwner ? "COMMISSION TO BE PAID OUT THIS WEEK" : "YOUR COMMISSION TO BE PAID OUT THIS WEEK"}</p><strong>{formatMoney(toBePaidOut)}</strong><span>{payableOrders.length} order{payableOrders.length === 1 ? "" : "s"} this week</span></div><i>DUE</i></section>
    <section className="panel order-payouts">
      {isOwner ? <div className="owner-order-head"><span>Sold by</span><span>Customer</span><span>Package</span><span>Status</span><span>To be paid</span><span>Profit</span></div> : <div className="rep-only-head"><span>Customer / order</span><span>Package</span><span>Status</span><span>To be paid</span></div>}
      {weekOrders.map((order) => {
        const canceled = order.status === "Canceled";
        const details = <><div><strong>{order.customer}</strong><small>{order.id} · Install {order.install}</small></div><div><b>{order.packageName}</b>{order.wifi && <small>+ Whole Home Wi-Fi</small>}</div><span className={statusClass(order.status)}>{order.status}</span><strong className="rep-pay">{formatMoney(canceled ? 0 : sellerPayout(order))}</strong></>;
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

function LeadsView({ leads, leadsImported, importLeads, clearImportedLeads, assignArea, setAssignArea, setTab, accountName, assignedRole, assignments, calledLeadIndexes, leadAssignmentRep, setLeadAssignmentRep, leadAssignmentCount, setLeadAssignmentCount, assignLeads, openLead }: { leads: Lead[]; leadsImported: boolean; importLeads: (files: FileList) => void; clearImportedLeads: () => void; assignArea: string; setAssignArea: (area: string) => void;  setTab: (tab: string) => void; accountName: string; assignedRole: string; assignments: Record<string, number[]>; calledLeadIndexes: number[]; leadAssignmentRep: string; setLeadAssignmentRep: (rep: string) => void; leadAssignmentCount: number; setLeadAssignmentCount: (count: number) => void; assignLeads: () => void; openLead: (index: number) => void }) {
  const isOwner = assignedRole === "Owner";
  const navItems = isOwner ? appNav : assignedRole === "Sales Team Leader" ? appNav.filter((item) => item !== "Team") : appNav.filter((item) => !["Team", "Compensation"].includes(item));
  const reps = ["Roniel", "Marcus Lee", "Nia Hart", "Alex Morgan", "Reese Nguyen"];
  const myLeads = assignments[accountName] ?? [];
  const leftToCall = myLeads.filter((index) => !calledLeadIndexes.includes(index));
  const claimed = new Set(Object.values(assignments).flat());
  const areas = [...new Set(leads.map((lead) => lead.area))].sort();
  const unassignedIn = (area: string) => leads.filter((lead, index) => !claimed.has(index) && (area === "All areas" || lead.area === area)).length;
  const unassigned = unassignedIn("All areas");
  const available = unassignedIn(assignArea);
  const listed = isOwner ? leads.map((_, index) => index) : myLeads;
  const shown = listed.slice(0, 200);
  return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><nav>{navItems.map((item) => <button key={item} className={item === "Leads" ? "active" : ""} onClick={() => setTab(item)}><span>{item === "Dashboard" ? "▦" : item === "Leads" ? "◉" : item === "Dialer" ? "◌" : item === "Calendar" ? "□" : item === "Orders" ? "▤" : item === "Leaderboard" ? "★" : item === "Team" ? "♙" : "◈"}</span>{item}</button>)}</nav><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><span>•••</span></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">{isOwner ? "LEAD DISTRIBUTION" : "MY LEAD QUEUE"}</p><h1>Leads.</h1><p className="subtitle">{isOwner ? `${unassigned} unassigned leads available.` : `${leftToCall.length} lead${leftToCall.length === 1 ? "" : "s"} left to call.`}</p></div></header>{isOwner && <section className="panel lead-assignment"><div><p className="eyebrow">ASSIGN LEADS</p><h2>Distribute the available queue.</h2><p>Assign a set number of unclaimed leads to each rep.</p></div><div className="assignment-controls"><RepSearchPicker reps={reps} value={leadAssignmentRep} onChange={setLeadAssignmentRep} />{areas.length > 1 && <label>Area<select value={assignArea} onChange={(event) => setAssignArea(event.target.value)}><option>All areas</option>{areas.map((area) => <option key={area}>{area}</option>)}</select></label>}<label>Lead amount<input type="number" min="1" max={Math.max(1, available)} value={leadAssignmentCount} onChange={(event) => setLeadAssignmentCount(Math.max(1, Number(event.target.value)))} /></label><button className="new-lead" disabled={!available || !leadAssignmentRep} onClick={assignLeads}>Assign leads</button></div><div className="lead-import"><div><b>{leadsImported ? `${leads.length.toLocaleString()} imported leads` : "Showing demo leads"}</b><span>{leadsImported ? `${available.toLocaleString()} unassigned in ${assignArea === "All areas" ? "all areas" : assignArea}. Saved in this browser only.` : "Import a CSV lead list, such as a file from private-leads, to replace them."}</span></div><label className="import-button">Import CSV<input type="file" accept=".csv,text/csv" multiple onChange={(event) => { if (event.target.files?.length) importLeads(event.target.files); event.target.value = ""; }} /></label>{leadsImported && <button className="plain-button" onClick={clearImportedLeads}>Back to demo leads</button>}</div><div className="assignment-summary">{reps.map((rep) => <span key={rep}><b>{rep}</b>{assignments[rep]?.length ?? 0} assigned</span>)}</div></section>}<section className="panel"><div className="panel-title"><div><p className="eyebrow">{isOwner ? "ALL LEADS" : "ASSIGNED TO YOU"}</p><h2>{isOwner ? `${leads.length.toLocaleString()} active leads` : `${myLeads.length.toLocaleString()} assigned leads`}</h2></div>{!isOwner && <span className="lead-count-chip">{leftToCall.length} left to call</span>}</div><div className="lead-list">{shown.map((index) => { const lead = leads[index]; const called = calledLeadIndexes.includes(index); return <button className="lead-row" onClick={() => openLead(index)} key={index}><div className="avatar blue">{lead.name.split(" ").map((name) => name[0]).join("")}</div><div className="lead-person"><strong>{lead.name}</strong><span>{lead.place}{lead.phone ? ` · ${lead.phone}` : " · No phone yet"}</span></div><span className="pack-pill">{lead.pack}</span><span className="score">{lead.score}</span><span className={`status ${called ? "" : "ready"}`}>{called ? "Called" : "Ready"}</span><span>›</span></button>; })}{listed.length > shown.length && <p className="lead-list-more">Showing the first 200 of {listed.length.toLocaleString()} leads.</p>}{!isOwner && !myLeads.length && <div className="empty-calendar"><span>○</span><p>You have no assigned leads yet. Your Owner will add leads to your queue.</p></div>}</div></section></section></main>;
}

function InstallLeaderboardView({ setTab, accountName, assignedRole, managedTeams, setManagedTeams, assignmentRep, setAssignmentRep, assignmentTeam, setAssignmentTeam, onRepAssigned, submittedOrders, statusOverrides }: { setTab: (tab: string) => void; accountName: string; assignedRole: string; managedTeams: { id: string; name: string; reps: string[] }[]; setManagedTeams: React.Dispatch<React.SetStateAction<{ id: string; name: string; reps: string[] }[]>>; assignmentRep: string; setAssignmentRep: (rep: string) => void; assignmentTeam: string; setAssignmentTeam: (team: string) => void; onRepAssigned: (message: string) => void; submittedOrders: Order[]; statusOverrides: Record<string, string> }) {
  const isOwner = assignedRole === "Owner";
  const navItems = isOwner ? appNav : assignedRole === "Sales Team Leader" ? appNav.filter((item) => item !== "Team") : appNav.filter((item) => !["Team", "Compensation"].includes(item));
  const allReps = ["Marcus Lee", "Nia Hart", "Alex Morgan", "Reese Nguyen", "Jordan Blake", "Cameron Ross", "Taylor James", "Morgan Hill", "Casey Rivers", "Sam Carter", "Jamie Grant", "Drew Adams", "Roniel"];
  // Count each rep's orders by their current status: "Installed" is a completed install, "Install scheduled" is a scheduled one.
  const countOrders = (rep: string, status: string) => submittedOrders.filter((order) => order.rep === rep && (statusOverrides[order.id] ?? order.status) === status).length;
  const byRank = (a: { installs: number; scheduled: number }, b: { installs: number; scheduled: number }) => b.installs - a.installs || b.scheduled - a.scheduled;
  const individualRankings = allReps.map((name) => ({ name, installs: countOrders(name, "Installed"), scheduled: countOrders(name, "Install scheduled"), team: managedTeams.find((team) => team.reps.includes(name))?.name ?? "Unassigned" })).sort(byRank);
  const repStats = Object.fromEntries(individualRankings.map((rep) => [rep.name, rep]));
  const teamRankings = managedTeams.map((team) => ({ ...team, installs: team.reps.reduce((sum, rep) => sum + (repStats[rep]?.installs ?? 0), 0), scheduled: team.reps.reduce((sum, rep) => sum + (repStats[rep]?.scheduled ?? 0), 0) })).sort(byRank);
  const totalInstalls = individualRankings.reduce((sum, rep) => sum + rep.installs, 0);
  const totalScheduled = individualRankings.reduce((sum, rep) => sum + rep.scheduled, 0);
  const assignRepToTeam = () => {
    const target = managedTeams.find((team) => team.id === assignmentTeam);
    if (!assignmentRep || !target) return;
    if (target.reps.includes(assignmentRep)) { onRepAssigned(`${assignmentRep} is already on ${target.name}`); return; }
    const previous = managedTeams.find((team) => team.reps.includes(assignmentRep));
    setManagedTeams((teams) => teams.map((team) => ({ ...team, reps: team.id === assignmentTeam ? [...team.reps.filter((rep) => rep !== assignmentRep), assignmentRep] : team.reps.filter((rep) => rep !== assignmentRep) })));
    onRepAssigned(`${assignmentRep} assigned to ${target.name}${previous ? ` (moved from ${previous.name})` : ""}`);
  };
  return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><nav>{navItems.map((item) => <button key={item} className={item === "Leaderboard" ? "active" : ""} onClick={() => setTab(item)}><span>{item === "Dashboard" ? "▦" : item === "Leads" ? "◉" : item === "Dialer" ? "◌" : item === "Calendar" ? "□" : item === "Orders" ? "▤" : item === "Leaderboard" ? "★" : item === "Team" ? "♙" : "◈"}</span>{item}</button>)}</nav><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><span>•••</span></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">INSTALLS</p><h1>Leaderboard.</h1><p className="subtitle">Ranked by completed installs, with scheduled installs alongside.</p></div></header><section className="agent-total"><div><p className="eyebrow">AGENT · ALL TEAMS</p><h2>{totalInstalls} completed installs · {totalScheduled} scheduled</h2><p>{allReps.length} reps across {managedTeams.length} teams.</p></div><span>COMPLETED<br/><b>+ SCHEDULED</b></span></section>{isOwner && <section className="panel team-manager"><div><p className="eyebrow">TEAM SETUP</p><h2>Rename teams and assign reps.</h2></div><div className="team-manager-controls"><RepSearchPicker reps={allReps} value={assignmentRep} onChange={setAssignmentRep} label="Rep" /><label>Team<select value={assignmentTeam} onChange={(event) => setAssignmentTeam(event.target.value)}>{managedTeams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}</select></label><button className="new-lead" disabled={!assignmentRep} onClick={assignRepToTeam}>Assign rep</button></div><div className="editable-team-list">{managedTeams.map((team) => <div key={team.id}><input aria-label={`${team.name} name`} value={team.name} onChange={(event) => setManagedTeams((items) => items.map((item) => item.id === team.id ? { ...item, name: event.target.value } : item))} /><span>{team.reps.length} reps</span><p className="team-rep-names">{team.reps.length ? team.reps.join(", ") : "No reps yet"}</p></div>)}</div></section>}<section className="leaderboard-layout"><article className="panel"><div className="panel-title"><div><p className="eyebrow">TEAMS</p><h2>Top 3 teams.</h2></div></div><div className="install-team-head"><span>Rank</span><span>Team</span><span>Reps</span><span>Scheduled</span><span>Installs</span></div>{teamRankings.slice(0, 3).map((team, index) => <div className="install-team-row" key={team.id}><span className="rank">{String(index + 1).padStart(2, "0")}</span><span className="team-rank-badge">{team.name[0]}</span><strong>{team.name}</strong><span>{team.reps.length} reps</span><span className="scheduled-count">{team.scheduled}</span><b>{team.installs}</b></div>)}</article><article className="panel"><div className="panel-title"><div><p className="eyebrow">INDIVIDUAL REPS</p><h2>Top 5 reps.</h2></div></div><div className="install-rank-head"><span>Rank</span><span>Rep</span><span>Team</span><span>Scheduled</span><span>Installs</span></div>{individualRankings.slice(0, 5).map((rep, index) => <div className="install-rank-row" key={rep.name}><span className="rank">{String(index + 1).padStart(2, "0")}</span><div className="avatar blue">{rep.name.split(" ").map((part) => part[0]).join("")}</div><strong>{rep.name}</strong><span>{rep.team}</span><span className="scheduled-count">{rep.scheduled}</span><b>{rep.installs}</b></div>)}</article></section></section></main>;
}

function OperationsView({ setTab, accountName, assignedRole, submittedOrders, statusOverrides, setStatusOverrides, leadHistory, notifications, show }: { setTab: (tab: string) => void; accountName: string; assignedRole: string; submittedOrders: Order[]; statusOverrides: Record<string, string>; setStatusOverrides: React.Dispatch<React.SetStateAction<Record<string, string>>>; leadHistory: string[]; notifications: string[]; show: (message: string) => void }) {
  const isOwner = assignedRole === "Owner";
  const navItems = isOwner ? appNav : assignedRole === "Sales Team Leader" ? appNav.filter((item) => item !== "Team") : appNav.filter((item) => !["Team", "Compensation"].includes(item));
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const orders = submittedOrders.filter((order) => isOwner || order.rep === accountName).map((order) => ({ ...order, currentStatus: statusOverrides[order.id] ?? order.status })).filter((order) => (statusFilter === "All" || order.currentStatus === statusFilter) && `${order.customer} ${order.rep} ${order.id}`.toLowerCase().includes(search.toLowerCase()));
  return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><nav>{navItems.map((item) => <button key={item} className={item === "Operations" ? "active" : ""} onClick={() => setTab(item)}><span>{item === "Dashboard" ? "▦" : item === "Leads" ? "◉" : item === "Dialer" ? "◌" : item === "Calendar" ? "□" : item === "Orders" ? "▤" : item === "Leaderboard" ? "★" : item === "Operations" ? "⚙" : item === "Team" ? "♙" : "◈"}</span>{item}</button>)}</nav><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><span>•••</span></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">OPERATIONS CENTER</p><h1>Workflow tools.</h1><p className="subtitle">Track fulfillment, assignments, and team activity.</p></div>{isOwner && <button className="new-lead" onClick={() => show("Payroll report exported — demo mode")}>Export payroll report</button>}</header><section className="operations-grid"><article className="panel"><div className="panel-title"><div><p className="eyebrow">INSTALL WORKFLOW</p><h2>Order status control.</h2></div></div><div className="operation-filters"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search customer, rep, or order" /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All</option><option>Proposal sent</option><option>Deposit received</option><option>Install scheduled</option><option>Installed</option><option>Canceled</option></select></div>{orders.map((order) => <div className="operation-order" key={order.id}><div><strong>{order.customer}</strong><small>{order.id} · {order.rep}</small></div><span>{order.packageName}</span>{isOwner ? <select value={order.currentStatus} onChange={(event) => { setStatusOverrides((items) => ({ ...items, [order.id]: event.target.value })); show(`${order.id} updated to ${event.target.value}`); }}><option>Proposal sent</option><option>Deposit received</option><option>Install scheduled</option><option>Installed</option><option>Canceled</option></select> : <span className="status ready">{order.currentStatus}</span>}</div>)}{!orders.length && <div className="empty-calendar"><span>○</span><p>{submittedOrders.length ? "No orders match these filters." : "Submitted orders will appear here."}</p></div>}</article><article className="panel"><div className="panel-title"><div><p className="eyebrow">NOTIFICATIONS</p><h2>Recent activity.</h2></div></div><div className="activity-list">{notifications.map((item, index) => <p key={`${item}-${index}`}><i/> {item}</p>)}</div><div className="panel-title operations-history-title"><div><p className="eyebrow">LEAD ASSIGNMENT HISTORY</p><h2>Latest changes.</h2></div></div><div className="activity-list">{leadHistory.length ? leadHistory.map((item, index) => <p key={`${item}-${index}`}><i/> {item}</p>) : <p className="muted-activity">No lead assignments yet.</p>}</div></article></section></section></main>;
}

function SplitCalendarView({ leads, setTab, nav, accountName, assignedRole, appointments, submittedOrders, calendarMode, setCalendarMode }: { leads: Lead[];  setTab: (tab: string) => void; nav: string[]; accountName: string; assignedRole: string; appointments: { leadIndex: number; date: string; time: string }[]; submittedOrders: Order[]; calendarMode: "appointments" | "installs"; setCalendarMode: (mode: "appointments" | "installs") => void }) {
  const currentDate = new Date();
  const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
  const monthDays = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const calendarCells = Array.from({ length: Math.ceil((monthStart.getDay() + monthDays) / 7) * 7 }, (_, index) => index - monthStart.getDay() + 1);
  const monthTitle = currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const todayKey = currentDate.toISOString().slice(0, 10);
  const installItems = submittedOrders.map((order) => ({ name: order.customer, date: fromKey(order.installDate), time: "Scheduled", detail: `${order.packageName} · ${order.id}` })).filter((item) => !Number.isNaN(item.date.getTime()));
  const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const activeItems = calendarMode === "appointments" ? appointments.map((appointment) => ({ name: leads[appointment.leadIndex].name, date: new Date(`${appointment.date}T12:00:00`), time: appointment.time, detail: leads[appointment.leadIndex].address })) : installItems;
  const title = calendarMode === "appointments" ? "Appointments" : "Scheduled installs";
  return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><nav>{nav.map((item) => <button key={item} className={item === "Calendar" ? "active" : ""} onClick={() => setTab(item)}><span>{item === "Dashboard" ? "▦" : item === "Leads" ? "◉" : item === "Dialer" ? "◌" : item === "Calendar" ? "□" : item === "Orders" ? "▤" : item === "Leaderboard" ? "★" : item === "Team" ? "♙" : "◈"}</span>{item}</button>)}</nav><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><span>•••</span></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">LIVE CALENDAR</p><h1>{title}.</h1><p className="subtitle">{calendarMode === "appointments" ? "Follow-ups booked from the Dialer." : "Install dates created from submitted orders."}</p></div></header><section className="calendar-switch"><button className={calendarMode === "appointments" ? "selected" : ""} onClick={() => setCalendarMode("appointments")}><i>◷</i><span>Appointments</span></button><button className={calendarMode === "installs" ? "selected" : ""} onClick={() => setCalendarMode("installs")}><i>⌂</i><span>Scheduled installs</span></button></section><section className="calendar-layout"><article className="panel calendar-month"><div className="month-title"><span/><h2>{monthTitle}</h2><span/></div><div className="weekday-row">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((day) => <span key={day}>{day}</span>)}</div><div className="month-grid">{calendarCells.map((day, index) => { const cellKey = day > 0 && day <= monthDays ? `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` : ""; const items = activeItems.filter((item) => dateKey(item.date) === cellKey); return <div key={`${day}-${index}`} className={`day-cell ${cellKey === todayKey ? "today" : ""}`}>{cellKey && <><b>{day}</b><div>{items.map((item) => <span className={calendarMode === "appointments" ? "appointment" : "install"} key={`${item.name}-${item.time}`}>{item.time} · {item.name.split(" ")[0]}</span>)}</div></>}</div>; })}</div></article><aside className="panel day-agenda"><p className="eyebrow">{title.toUpperCase()}</p><h2>{activeItems.length ? `Upcoming ${title.toLowerCase()}` : `No ${title.toLowerCase()} yet.`}</h2>{activeItems.length ? activeItems.sort((a, b) => a.date.getTime() - b.date.getTime()).map((item) => <div className={`agenda-item ${calendarMode === "appointments" ? "appointment-item" : "install-item"}`} key={`${item.name}-${item.time}`}><time>{item.date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}<br/><span>{item.time}</span></time><div><strong>{calendarMode === "appointments" ? "Appointment" : "Install"} · {item.name}</strong><p>{item.detail}</p><small>{calendarMode === "appointments" ? "Booked from Dialer" : "Submitted order"}</small></div></div>) : <div className="empty-calendar"><span>○</span><p>{calendarMode === "appointments" ? "Book an appointment from the Dialer and it will appear here." : "Submit an order with an install date and it will appear here."}</p></div>}</aside></section></section></main>;
}

function CompensationFinanceTeamOverride({ selectedTeam, setSelectedTeam, setTab, accountName, assignedRole }: { selectedTeam: string; setSelectedTeam: (team: string) => void; setTab: (tab: string) => void; accountName: string; assignedRole: string }) {
  const teamData = teamsData.find((item) => item.name === selectedTeam) ?? teamsData[0];
  const finance = teamFinances[teamData.name];
  const installs = teamInstallTotals[teamData.name];
  const overrideRate = 25;
  const leaderInstalls = finance.reps.find(([name]) => name === finance.leader)?.[1] ?? 0;
  const teamMemberInstalls = installs - leaderInstalls;
  const repPayout = finance.reps.reduce((sum, [, , compensation]) => sum + compensation, 0);
  const teamOverride = teamMemberInstalls * overrideRate;
  const stackTotal = 0;
  const grossProfit = stackTotal - repPayout - teamOverride;
  const money = (amount: number) => `$${amount.toLocaleString()}`;
  return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><nav>{appNav.map((item) => <button key={item} className={item === "Compensation" ? "active" : ""} onClick={() => setTab(item)}><span>{item === "Dashboard" ? "▦" : item === "Leads" ? "◉" : item === "Dialer" ? "◌" : item === "Calendar" ? "□" : item === "Orders" ? "▤" : item === "Team" ? "♙" : "◈"}</span>{item}</button>)}</nav><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><span>•••</span></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">COMPENSATION VIEW</p><h1>Team override finances.</h1><p className="subtitle">Overrides are based on team-member installs only—not the leader’s own sales.</p></div></header><section className="team-switcher">{teamsData.map((team) => <button key={team.name} className={team.name === teamData.name ? "selected" : ""} onClick={() => setSelectedTeam(team.name)}><span>{team.name}</span><small>{team.commission} commission</small></button>)}</section><section className="leader-banner"><div><p className="eyebrow">TEAM LEADER · {finance.leader.toUpperCase()}</p><h2>{teamMemberInstalls} team-member installs eligible for override</h2><p>The leader’s {leaderInstalls} personal installs are excluded from their team override calculation.</p></div><div><small>TEAM OVERRIDE PAYOUT</small><strong>{money(teamOverride)}</strong><span>{overrideRate ? `${money(overrideRate)} × ${teamMemberInstalls} team installs` : "Override unlocks at 60 team installs"}</span></div></section><section className="finance-kpis"><article><p>Stack payout</p><strong>{money(stackTotal)}</strong><span>Owner payout for this team’s orders</span></article><article><p>Rep compensation paid</p><strong>{money(repPayout)}</strong><span>Personal sales compensation</span></article><article><p>Team override payout</p><strong>{money(teamOverride)}</strong><span>Team-member installs only</span></article><article className="profit-card"><p>AGENT profit</p><strong>{money(grossProfit)}</strong><span>Stack payout less rep payouts and team override</span></article></section><section className="panel rep-comp-table"><div className="panel-title"><div><p className="eyebrow">INDIVIDUAL REP PAYOUTS</p><h2>Completed installs & compensation.</h2></div><span className="table-note">Leader override excludes personal installs</span></div><div className="rep-comp-head"><span>Sales rep</span><span>Completed installs</span><span>Compensation paid</span></div>{finance.reps.map(([name, installCount, compensation], index) => <div className="rep-comp-row" key={name}><div><span className="rank">0{index + 1}</span><div className={`avatar ${index === 1 ? "violet" : index === 2 ? "orange" : "blue"}`}>{name.split(" ").map((part) => part[0]).join("")}</div><strong>{name}{name === finance.leader && <small>Team leader · personal installs excluded</small>}</strong></div><b>{installCount}</b><strong>{money(compensation)}</strong></div>)}</section></section></main>;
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
  const [ownerAllTeams, setOwnerAllTeams] = useState(true);
  const [selectedTeam, setSelectedTeam] = useState("Team Alpha");
  const [assignedRole, setAssignedRole] = useState("Owner");
  const [accountName, setAccountName] = useState("Agent");
  const [calledLeadIndexes, setCalledLeadIndexes] = useState<number[]>([]);
  const [saleFormOpen, setSaleFormOpen] = useState(false);
  const [saleLeadIndex, setSaleLeadIndex] = useState(0);
  const [salePackage, setSalePackage] = useState("1 Gig");
  const [saleWifi, setSaleWifi] = useState(false);
  const [saleSecurity, setSaleSecurity] = useState(false);
  const [installDate, setInstallDate] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [submittedOrders, setSubmittedOrders] = useState<Order[]>([]);
  const [appointments, setAppointments] = useState<{ leadIndex: number; date: string; time: string }[]>([]);
  const [leadOutcomes, setLeadOutcomes] = useState<Record<number, string>>({});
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
  const [orderStatusOverrides, setOrderStatusOverrides] = useState<Record<string, string>>({});
  const [leadHistory, setLeadHistory] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<string[]>(["Operations workspace is ready."]);
  const currentLead = leads[leadIndex];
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
  const logOutcome = (lead: number, outcome: string) => setLeadOutcomes((items) => ({ ...items, [lead]: outcome }));
  // Returns a message when the order can't be saved, or "" when it was.
  const submitSale = (sale: NewSale) => {
    const taken = submittedOrders.map((order) => order.id.toLowerCase());
    let nextNumber = 10500 + submittedOrders.length;
    while (taken.includes(`ag-${nextNumber}`)) nextNumber += 1;
    const id = sale.orderNumber.trim() || `AG-${nextNumber}`;
    if (taken.includes(id.toLowerCase())) return `Order ${id} is already in the list. Check the number.`;
    const customer = leads[sale.leadIndex];
    setSubmittedOrders((orders) => [{ customer: customer.name, id, packageName: sale.packageName, wifi: sale.wifi, security: sale.security, rep: accountName, status: "Install scheduled", install: shortDay(sale.installDate), installDate: sale.installDate, submittedAt: Date.now() }, ...orders]);
    markCalled(sale.leadIndex);
    logOutcome(sale.leadIndex, "Sold");
    setSaleFormOpen(false);
    setTab("Orders");
    show(`Order ${id} submitted for ${customer.name}`);
    return "";
  };
  const signOut = () => { setIsAuthenticated(false); setUsername(""); setPassword(""); setLoginError(""); setNotice(""); setTab("Dashboard"); };
  const openSaleSubmission = () => {
    rememberCall();
    setSaleLeadIndex(leadIndex);
    setSalePackage("1 Gig");
    setSaleWifi(false);
    setSaleSecurity(false);
    setInstallDate("");
    setOrderNumber("");
    setSaleFormOpen(true);
  };
  const assignLeads = () => {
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
    setImportedLeads(imported);
    resetLeadWork();
    const saved = saveLeads(imported);
    show(`${imported.length.toLocaleString()} leads imported${saved ? "" : " (too large to keep after a refresh)"}`);
  };
  const clearImportedLeads = () => { setImportedLeads(null); saveLeads(null); resetLeadWork(); show("Back to demo leads"); };

  const saleContactIndexes = [leadIndex, ...calledLeadIndexes.filter((index) => index !== leadIndex)];
  const metrics = useMemo(() => [["Dials today", String(dialsToday), "0%", "→"], ["Conversations", "0", "0% connect", "→"], ["Scheduled installs", "0", "0 today", "→"], ["Potential commission", "$0", "0 installs", "→"]], [dialsToday]);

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
    return <main className="login-page"><section className="login-panel"><div className="login-brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="login-copy"><p className="eyebrow">AGENT DIAL</p><h1>Welcome back.</h1><p>Sign in to your operations workspace.</p></div><form onSubmit={signIn}><label>Username<input autoComplete="username" value={username} onChange={(event) => { setUsername(event.target.value); setLoginError(""); }} placeholder="Enter username" /></label><label>Password<input autoComplete="current-password" type="password" value={password} onChange={(event) => { setPassword(event.target.value); setLoginError(""); }} placeholder="Enter password" /></label>{loginError && <p className="login-error">{loginError}</p>}<button type="submit">Sign in to AGENT Dial →</button></form><p className="demo-note">Demo admin: <b>Agent</b> / <b>000</b><br/>Demo Sales Rep: <b>roniel</b> / <b>000</b><br/>Demo Team Leader: <b>marcus</b> / <b>000</b></p></section><aside className="login-art"><div className="art-grid"/><div className="art-copy"><p className="eyebrow">ONE PLATFORM. ONE PACE.</p><h2>Every lead,<br/>moving forward.</h2><p>Dial, schedule, install, and grow—all from the AGENT command center.</p></div></aside></main>;
  }

  const renderTab = () => {
  if (tab === "Operations") {
    return <><OperationsView setTab={setTab} accountName={accountName} assignedRole={assignedRole} submittedOrders={submittedOrders} statusOverrides={orderStatusOverrides} setStatusOverrides={setOrderStatusOverrides} leadHistory={leadHistory} notifications={notifications} show={show} />{notice && <div className="toast">✓ {notice}</div>}</>;
  }

  if (tab === "Leads") {
    return <><LeadsView leads={leads} leadsImported={importedLeads !== null} importLeads={importLeads} clearImportedLeads={clearImportedLeads} assignArea={assignArea} setAssignArea={setAssignArea} setTab={setTab} accountName={accountName} assignedRole={assignedRole} assignments={leadAssignments} calledLeadIndexes={calledLeadIndexes} leadAssignmentRep={leadAssignmentRep} setLeadAssignmentRep={setLeadAssignmentRep} leadAssignmentCount={leadAssignmentCount} setLeadAssignmentCount={setLeadAssignmentCount} assignLeads={assignLeads} openLead={(index) => { setLeadIndex(index); setTab("Dialer"); }} />{notice && <div className="toast">✓ {notice}</div>}</>;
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
    return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><nav>{nav.map((item) => <button key={item} className={item === "Calendar" ? "active" : ""} onClick={() => setTab(item)}><span>{item === "Dashboard" ? "▦" : item === "Leads" ? "◉" : item === "Dialer" ? "◌" : item === "Calendar" ? "□" : item === "Orders" ? "▤" : item === "Leaderboard" ? "★" : item === "Team" ? "♙" : "◈"}</span>{item}</button>)}</nav><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><span>•••</span></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">LIVE CALENDAR</p><h1>Appointments.</h1><p className="subtitle">A clean calendar for {monthTitle}.</p></div></header><section className="calendar-layout"><article className="panel calendar-month"><div className="month-title"><span/><h2>{monthTitle}</h2><span/></div><div className="weekday-row">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((day) => <span key={day}>{day}</span>)}</div><div className="month-grid">{calendarCells.map((day, index) => { const dateKey = day > 0 && day <= monthDays ? `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` : ""; const dayAppointments = appointments.filter((appointment) => appointment.date === dateKey); return <div key={`${day}-${index}`} className={`day-cell ${dateKey === todayKey ? "today" : ""}`}>{dateKey && <><b>{day}</b><div>{dayAppointments.map((appointment) => <span className="appointment" key={`${appointment.leadIndex}-${appointment.time}`}>{appointment.time} · {leads[appointment.leadIndex].name.split(" ")[0]}</span>)}</div></>}</div>; })}</div></article><aside className="panel day-agenda"><p className="eyebrow">UPCOMING APPOINTMENTS</p><h2>{appointments.length ? "Scheduled visits" : "No appointments yet."}</h2>{appointments.length ? appointments.sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).map((appointment) => <div className="agenda-item appointment-item" key={`${appointment.leadIndex}-${appointment.date}-${appointment.time}`}><time>{new Date(`${appointment.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}<br/><span>{appointment.time}</span></time><div><strong>Appointment · {leads[appointment.leadIndex].name}</strong><p>{leads[appointment.leadIndex].address}</p><small>Booked from Dialer</small></div></div>) : <div className="empty-calendar"><span>○</span><p>Book an appointment from the Dialer and it will appear here.</p></div>}</aside></section></section>{notice && <div className="toast">✓ {notice}</div>}</main>;
  }

  if (tab === "Leaderboard") {
    return <><InstallLeaderboardView setTab={setTab} accountName={accountName} assignedRole={assignedRole} managedTeams={managedTeams} setManagedTeams={setManagedTeams} assignmentRep={teamAssignmentRep} setAssignmentRep={setTeamAssignmentRep} assignmentTeam={teamAssignmentTarget} setAssignmentTeam={setTeamAssignmentTarget} onRepAssigned={(message) => { show(message); setNotifications((items) => [message, ...items]); }} submittedOrders={submittedOrders} statusOverrides={orderStatusOverrides} />{notice && <div className="toast">✓ {notice}</div>}</>;
  }

  if (tab === "Team") {
    const selected = managedTeams.find((item) => item.name === selectedTeam) ?? managedTeams[0];
    const showAll = isOwner && ownerAllTeams;
    // Live (not canceled) orders drive every number on this page.
    const liveOrders = submittedOrders.filter((order) => (orderStatusOverrides[order.id] ?? order.status) !== "Canceled");
    const ordersFor = (reps: string[]) => liveOrders.filter((order) => reps.includes(order.rep));
    const sumPay = (orders: Order[]) => orders.reduce((sum, order) => sum + sellerPayout(order), 0);
    const installRate = (orders: Order[]) => orders.length ? `${Math.round(orders.filter((order) => (orderStatusOverrides[order.id] ?? order.status) === "Installed").length / orders.length * 100)}%` : "0%";
    const viewReps = showAll ? managedTeams.flatMap((team) => team.reps) : selected.reps;
    const viewOrders = showAll ? liveOrders : ordersFor(selected.reps);
    const teamOf = (rep: string) => managedTeams.find((team) => team.reps.includes(rep))?.name ?? "Unassigned";
    const payingOut = sumPay(viewOrders);
    const agentProfit = viewOrders.reduce((sum, order) => sum + orderProfit(order), 0);
    return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><nav>{nav.map((item) => <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}><span>{item === "Dashboard" ? "▦" : item === "Lead packs" ? "◉" : item === "Dialer" ? "◌" : item === "Calendar" ? "□" : item === "Orders" ? "▤" : "♙"}</span>{item}</button>)}</nav><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><span>•••</span></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">WEEKLY PERFORMANCE</p><h1>Team performance.</h1><p className="subtitle">{showAll ? "AGENT as a whole: every team added together." : "Compare team outcomes and individual contribution."}</p></div><div className="header-actions"><button className="plain-button" onClick={() => show("Weekly report prepared — demo mode")}>Export report →</button></div></header><section className="team-switcher">{isOwner && <button className={showAll ? "selected" : ""} onClick={() => setOwnerAllTeams(true)}><span>AGENT · All teams</span><small>{formatMoney(sumPay(liveOrders))} commission</small></button>}{managedTeams.map((item) => <button key={item.id} className={!showAll && selected.id === item.id ? "selected" : ""} onClick={() => { setOwnerAllTeams(false); setSelectedTeam(item.name); }}><span>{item.name}</span><small>{formatMoney(sumPay(ordersFor(item.reps)))} commission</small></button>)}</section><section className="team-scorecard"><article><p>Total commission</p><strong>{formatMoney(payingOut)}</strong><span>This week</span></article><article className="team-total"><p>Sold appointments</p><strong>{viewOrders.length}</strong><span>{showAll ? "All teams combined" : "Team total"}</span></article><article><p>Close percent</p><strong>0%</strong><span>Qualified leads → orders</span></article><article><p>Install percent</p><strong>{installRate(viewOrders)}</strong><span>Orders → completed installs</span></article><article><p>Amount of reps</p><strong>{viewReps.length}</strong><span>{showAll ? `Across ${managedTeams.length} teams` : "On this team"}</span></article></section>{showAll && <section className="team-scorecard agent-money"><article><p>Paying out</p><strong>{formatMoney(payingOut)}</strong><span>Owed to reps and leaders</span></article><article className="team-total"><p>AGENT profit</p><strong>{formatMoney(agentProfit)}</strong><span>Stack payout less rep payout</span></article></section>}<section className="panel team-members"><div className="panel-title"><div><p className="eyebrow">{showAll ? "AGENT · ALL TEAMS" : selected.name.toUpperCase()} · INDIVIDUAL PERFORMANCE</p><h2>Who is driving the numbers.</h2></div><button className="plain-button" onClick={() => show("Team filters opened — demo mode")}>This week ⌄</button></div><div className="member-head"><span>Agent</span><span>Commission</span><span>Close %</span><span>Install %</span></div>{viewReps.map((name, index) => <div className="member-row" key={name}><div><span className="rank">{String(index + 1).padStart(2, "0")}</span><div className={`avatar ${index % 3 === 1 ? "violet" : index % 3 === 2 ? "orange" : "blue"}`}>{name.split(" ").map((part) => part[0]).join("")}</div><strong>{name}{showAll && <small className="member-team">{teamOf(name)}</small>}</strong></div><span>{formatMoney(sumPay(ordersFor([name])))}</span><b>0%</b><b>{installRate(ordersFor([name]))}</b></div>)}</section></section>{notice && <div className="toast">✓ {notice}</div>}</main>;
  }

  if (tab === "Orders") {
    return <><OrdersDashboardView setTab={setTab} show={show} submittedOrders={submittedOrders} statusOverrides={orderStatusOverrides} accountName={accountName} assignedRole={assignedRole} />{notice && <div className="toast">✓ {notice}</div>}</>;
  }

  if (tab === "Compensation" && isTeamLeader) {
    const leaderTeam = teamsData.find((item) => item.name === "Team Alpha") ?? teamsData[0];
    const finance = teamFinances[leaderTeam.name];
    const installs = teamInstallTotals[leaderTeam.name];
    const leaderInstalls = finance.reps.find(([name]) => name === accountName)?.[1] ?? 0;
    const eligibleInstalls = installs - leaderInstalls;
    const overrideRate = 25;
    const overrideTotal = eligibleInstalls * overrideRate;
    const compensationTotal = finance.reps.reduce((sum, [, , payout]) => sum + payout, 0);
    const money = (amount: number) => `$${amount.toLocaleString()}`;
    return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><nav>{nav.map((item) => <button key={item} className={item === "Compensation" ? "active" : ""} onClick={() => setTab(item)}><span>{item === "Dashboard" ? "▦" : item === "Leads" ? "◉" : item === "Dialer" ? "◌" : item === "Calendar" ? "□" : item === "Orders" ? "▤" : item === "Leaderboard" ? "★" : "◈"}</span>{item}</button>)}</nav><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">M</div><div><strong>{accountName}</strong><small>Sales Team Leader</small></div><span>•••</span></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">TEAM LEADER COMPENSATION</p><h1>{leaderTeam.name} compensation.</h1><p className="subtitle">Team payout and override amounts for your team.</p></div></header><section className="leader-banner"><div><p className="eyebrow">YOUR TEAM OVERRIDE</p><h2>{eligibleInstalls} eligible team installs</h2><p>Your {leaderInstalls} personal installs are excluded from the team override.</p></div><div><small>OVERRIDE PAYOUT</small><strong>{money(overrideTotal)}</strong><span>{overrideRate ? `${money(overrideRate)} × ${eligibleInstalls} team installs` : "Override unlocks at 60 installs"}</span></div></section><section className="finance-kpis"><article><p>Team installs</p><strong>{installs}</strong><span>Completed installs</span></article><article><p>Team compensation paid</p><strong>{money(compensationTotal)}</strong><span>Rep compensation only</span></article><article><p>Your override rate</p><strong>{money(overrideRate)}</strong><span>Per eligible team install</span></article></section><section className="panel rep-comp-table"><div className="panel-title"><div><p className="eyebrow">TEAM REP COMPENSATION</p><h2>Installs & payouts.</h2></div><span className="table-note">No owner profit shown</span></div><div className="rep-comp-head"><span>Sales rep</span><span>Completed installs</span><span>Compensation paid</span></div>{finance.reps.map(([name, installCount, payout], index) => <div className="rep-comp-row" key={name}><div><span className="rank">0{index + 1}</span><div className={`avatar ${index === 1 ? "violet" : index === 2 ? "orange" : "blue"}`}>{name.split(" ").map((part) => part[0]).join("")}</div><strong>{name}{name === accountName && <small>Team leader · personal installs excluded</small>}</strong></div><b>{installCount}</b><strong>{money(payout)}</strong></div>)}</section></section></main>;
  }

  if (tab === "Compensation" && isOwner) {
    return <CompensationFinanceTeamOverride selectedTeam={selectedTeam} setSelectedTeam={setSelectedTeam} setTab={setTab} accountName={accountName} assignedRole={assignedRole} />;
  }

  if (tab === "Compensation") {
    const selected = teamsData.find((item) => item.name === selectedTeam) ?? teamsData[0];
    const installs = teamInstallTotals[selected.name];
    const override = installs >= 120 ? 100 : installs >= 60 ? 50 : 0;
    return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div><div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div><nav>{nav.map((item) => <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}><span>{item === "Dashboard" ? "▦" : item === "Leads" ? "◉" : item === "Dialer" ? "◌" : item === "Calendar" ? "□" : item === "Orders" ? "▤" : item === "Team" ? "♙" : "◈"}</span>{item}</button>)}</nav><div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><span>•••</span></div></div></aside><section className="workspace-main"><header><div><p className="eyebrow">COMPENSATION</p><h1>Pay plans & overrides.</h1><p className="subtitle">Signed in as {accountName} · {assignedRole}</p></div></header><section className="role-callout"><div><p className="eyebrow">ASSIGNED ROLE</p><h2>{assignedRole}</h2><p>Your completed sale payout is determined by the selected package. Whole Home Wi-Fi does not add to rep or team leader pay.</p></div><span>AGENT DIAL<br/><b>DEMO PLAN</b></span></section><section className="pay-plan-grid">{Object.entries(payPlans).map(([role, tiers]) => <article className="panel pay-plan" key={role}><p className="eyebrow">{role === "Owner" ? "OWNER PLAN" : "SALES REP PLAN"}</p><h2>{role}</h2><div>{tiers.map(([tier, value]) => <span key={tier}><b>{tier}</b><strong>{value}</strong></span>)}</div>{role === "Owner" && <p className="wifi-pay">+ $45 Whole Home Wi-Fi add-on</p>}</article>)}</section><section className="panel override-panel"><div className="panel-title"><div><p className="eyebrow">TEAM LEADER OVERRIDE</p><h2>Completed-install milestone bonus.</h2></div><div className="team-override-switch">{teamsData.map((item) => <button className={selected.name === item.name ? "selected" : ""} onClick={() => setSelectedTeam(item.name)} key={item.name}>{item.name}</button>)}</div></div><div className="override-body"><div><b>{selected.name}</b><span>{installs} completed installs</span></div><div className={override ? "override-live" : "override-waiting"}><small>CURRENT OVERRIDE</small><strong>{override ? `$${override}` : "$0"}</strong><span>{override ? "per completed install" : `${60 - installs} installs to first level`}</span></div><div className="override-levels"><span className={installs >= 60 ? "reached" : ""}><b>60 installs</b><strong>$50 override</strong></span><span className={installs >= 120 ? "reached" : ""}><b>120 installs</b><strong>$100 override</strong></span></div></div></section></section>{notice && <div className="toast">✓ {notice}</div>}</main>;
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark" aria-hidden="true" /><span>AGENT<span className="brand-dot">.</span></span></div>
        <div className="workspace"><span className="workspace-icon">◈</span><div><small>WORKSPACE</small><strong>Dial Operations</strong></div><span>⌄</span></div>
        <nav>{nav.map((item) => <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}><span>{item === "Dashboard" ? "▦" : item === "Leads" ? "◉" : item === "Dialer" ? "◌" : item === "Calendar" ? "□" : item === "Orders" ? "▤" : item === "Team" ? "♙" : "◈"}</span>{item}</button>)}</nav>
        <div className="sidebar-bottom"><button><span>?</span>Help center</button><div className="agent-card"><div className="avatar orange">{accountName[0]}</div><div><strong>{accountName}</strong><small>{assignedRole}</small></div><span>•••</span></div></div>
      </aside>

      <section className="workspace-main">
        <header><div><p className="eyebrow">SATURDAY, OCTOBER 12</p><h1>{tab === "Dashboard" ? `Good ${greetingPeriod}, ${accountName.split(" ")[0]}.` : tab}</h1><p className="subtitle">{tab === "Dashboard" ? `Today’s target is ${dailyDialTarget} dials.` : "Your demo operations workspace."}</p></div><div className="header-actions"><button className="icon-button">⌕</button><button className="icon-button has-dot">♧</button><button className="new-lead" onClick={() => show("Lead intake opened — demo mode")}>+ New lead</button></div></header>

        {tab === "Dashboard" ? <>
        <div className="content-grid">
          <div className="primary-column">
            <section className="metric-grid">{metrics.map(([label, value, trend, arrow]) => <article className="metric-card" key={label}><p>{label}</p><div><strong>{value}</strong><span>{arrow} {trend}</span></div><div className="micro-bars no-activity"><i/><i/><i/><i/><i/><i/><i/></div></article>)}</section>

            <section className="panel pacing"><div className="panel-title"><div><p className="eyebrow">DAILY PACING</p><h2>Keep the momentum.</h2></div><button className="plain-button" onClick={() => show("Daily activity report ready")}>View report →</button></div><div className="pace-row"><div className="ring" style={{ background: `conic-gradient(var(--blue) ${dailyPacePercent}, #e8edf4 0)` }}><b>{dialsToday}</b><span>/ {dailyDialTarget}</span></div><div className="pace-copy"><strong>{Math.max(0, dailyDialTarget - dialsToday)} dials to reach today’s target</strong><p>Start dialing to see your pace for today.</p></div><div className="pace-stat"><strong>0:00</strong><span>avg. talk time</span></div></div><div className="progress"><span style={{ width: dailyPacePercent }}/></div><div className="progress-labels"><span>0</span><span>Target {dailyDialTarget}</span></div></section>
            <section className="panel team-performance"><div><p className="eyebrow">TEAM PERFORMANCE · THIS WEEK</p><h2>$0 in total commission</h2></div><div className="team-kpis"><span><b>0%</b> close percent</span><span><b>0%</b> install percent</span><button className="plain-button" onClick={() => setTab("Team")}>View team →</button></div></section>

            <section className="panel leads-panel"><div className="panel-title"><div><p className="eyebrow">PRIORITY QUEUE</p><h2>Fresh leads, ready now.</h2></div><button className="plain-button" onClick={() => setTab("Leads")}>See all leads →</button></div><div className="lead-list">{leads.slice(0, 5).map((lead, i) => <button className="lead-row" onClick={() => { setLeadIndex(i); setTab("Dialer"); }} key={lead.name}><div className={`avatar ${i === 1 ? "violet" : i === 2 ? "green" : "blue"}`}>{lead.name.split(" ").map(n => n[0]).join("")}</div><div className="lead-person"><strong>{lead.name}</strong><span>{lead.place} · {lead.time}</span></div><span className="pack-pill">{lead.pack}</span><span className="score">{lead.score}</span><span className={`status ${lead.status === "Ready" ? "ready" : ""}`}>{lead.status}</span><span>›</span></button>)}</div></section>
          </div>

          <aside className="right-column">
            <section className="dialer-card"><div className="dialer-head"><span className="live-dot"/> SIMULATED DIALER <button onClick={() => show("Dialer settings opened")}>⚙</button></div><div className="dialer-lead"><div className="avatar blue large">{currentLead.name.split(" ").map(n => n[0]).join("")}</div><div><p>UP NEXT · {pack.toUpperCase()}</p><h3>{currentLead.name}</h3><span>{currentLead.place}</span></div></div><div className="phone-number">{currentLead.phone}</div><div className="dialer-actions"><button className="skip" onClick={() => { setLeadIndex((leadIndex + 1) % leads.length); show("Lead skipped — next lead loaded"); }}>Skip</button><button className={dialing ? "call active-call" : "call"} onClick={() => { if (!dialing) { rememberCall(); countCall(); } setDialing(!dialing); show(dialing ? "Call ended — outcome saved" : `Calling ${currentLead.name}…`); }}>{dialing ? "End call" : "◌  Start call"}</button></div><div className="call-note"><span>⌁</span><p><b>Address</b><br/>{currentLead.address}</p></div></section>
            <section className="panel appointments"><div className="panel-title"><div><p className="eyebrow">TODAY</p><h2>Appointments</h2></div><button className="plain-button" onClick={() => setTab("Calendar")}>Open calendar →</button></div><div className="appointment"><b>10:30</b><span className="appointment-dot blue-dot"/><div><strong>Site visit · Morgan Reed</strong><p>Appointment calendar</p></div></div><div className="appointment"><b>2:00</b><span className="appointment-dot orange-dot"/><div><strong>Install window · Diaz home</strong><p>Install calendar</p></div></div><button className="add-event" onClick={() => show("Event composer opened — demo mode")}>+ Add event</button></section>
          </aside>
        </div>
        </> : tab === "Leads" ? <section className="page-stack">
          <section className="panel page-toolbar"><div><p className="eyebrow">LIVE LEADS</p><h2>All active conversations.</h2></div><button className="new-lead" onClick={() => show("Lead list refreshed — demo data")}>Refresh leads</button></section>
          <section className="panel"><div className="panel-title"><div><p className="eyebrow">LEADS</p><h2>{leads.length} leads available</h2></div></div><div className="lead-list">{leads.map((lead, i) => <button className="lead-row" onClick={() => { setLeadIndex(i); setTab("Dialer"); }} key={lead.name}><div className={`avatar ${i === 1 ? "violet" : i === 2 ? "green" : "blue"}`}>{lead.name.split(" ").map(n => n[0]).join("")}</div><div className="lead-person"><strong>{lead.name}</strong><span>{lead.place} · {lead.phone} · {lead.time}</span></div><span className="score">{lead.score}</span><span className={`status ${lead.status === "Ready" ? "ready" : ""}`}>{lead.status}</span><span>›</span></button>)}</div></section>
        </section> : tab === "Dialer" ? <section className="dialer-page">
          <section className="dialer-card focus-dialer"><div className="dialer-head"><span className="live-dot"/> POWER DIALER · READY <button onClick={() => show("Dialer settings opened")}>⚙</button></div><div className="dialer-lead dialer-lead-large"><div className="avatar blue large">{currentLead.name.split(" ").map(n => n[0]).join("")}</div><div><p>LEAD SCORE {currentLead.score} · {currentLead.pack.toUpperCase()}</p><h3>{currentLead.name}</h3><span>{currentLead.place} · Homeowner · Requested quote</span></div></div><div className="contact-details"><div><small>PHONE</small><strong>{currentLead.phone}</strong></div><div><small>ADDRESS</small><strong>{currentLead.address}</strong></div></div><div className="dialer-actions"><button className="skip" onClick={() => { setLeadIndex((leadIndex + 1) % leads.length); show("Lead skipped — next lead loaded"); }}>Skip lead</button><button className={dialing ? "call active-call" : "call"} onClick={() => { if (!dialing) { rememberCall(); countCall(); } setDialing(!dialing); show(dialing ? "Call ended — outcome saved" : `Calling ${currentLead.name}…`); }}>{dialing ? "End call" : "◌  Click to call"}</button></div></section>
          <section className="panel outcome-panel"><p className="eyebrow">AFTER THE CALL</p><h2>Log an outcome</h2><div className="outcome-actions">{["Booked appointment", "Interested", "No answer", "Not qualified"].map(outcome => <button onClick={() => outcome === "Booked appointment" ? setAppointmentFormOpen(true) : (logOutcome(leadIndex, outcome), show(`${outcome} saved for ${currentLead.name}`))} key={outcome}>{outcome}</button>)}</div>{appointmentFormOpen && <div className="appointment-modal"><form onSubmit={(event) => { event.preventDefault(); setAppointments((items) => [...items, { leadIndex, date: appointmentDate, time: appointmentTime }]); logOutcome(leadIndex, "Booked"); setAppointmentFormOpen(false); show(`Appointment booked for ${currentLead.name}`); }}><div><p className="eyebrow">BOOK APPOINTMENT</p><h3>{currentLead.name}</h3></div><label>Date<input type="date" value={appointmentDate} required onChange={(event) => setAppointmentDate(event.target.value)} /></label><label>Time<input type="time" value={appointmentTime} required onChange={(event) => setAppointmentTime(event.target.value)} /></label><div><button type="button" className="cancel-sale" onClick={() => setAppointmentFormOpen(false)}>Cancel</button><button type="submit" className="confirm-sale">Add to calendar</button></div></form></div>}<button className="submit-sale" onClick={openSaleSubmission}>Submit closed sale →</button></section>
        </section> : tab === "Calendar" ? <section className="page-stack"><section className="panel calendar-head"><div><p className="eyebrow">OCTOBER 2024</p><h2>Appointments & installations.</h2></div><button className="new-lead" onClick={() => show("Event composer opened — demo mode")}>+ Add event</button></section><section className="calendar-layout"><article className="panel calendar-month"><div className="month-title"><button onClick={() => show("Previous month — demo mode")}>‹</button><h2>October 2024</h2><button onClick={() => show("Next month — demo mode")}>›</button></div><div className="weekday-row">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(day => <span key={day}>{day}</span>)}</div><div className="month-grid">{calendarDays.map((day, i) => <button key={`${day}-${i}`} className={`day-cell ${day === "12" ? "today" : ""}`} onClick={() => day && show(`${day} October selected`)}>{day && <><b>{day}</b><div>{(calendarEvents[day] || []).map(event => <span className={event.type} key={event.label}>{event.label}</span>)}</div></>}</button>)}</div></article><aside className="panel day-agenda"><p className="eyebrow">SATURDAY, OCTOBER 12</p><h2>Today’s schedule</h2><div className="agenda-item appointment-item"><time>10:30<br/><span>AM</span></time><div><strong>Site visit · Morgan Reed</strong><p>245 Pinehurst Dr · 45 min</p><small>Appointment calendar</small></div></div><div className="agenda-item install-item"><time>2:00<br/><span>PM</span></time><div><strong>Install · Diaz home</strong><p>Crew 3 · Confirmed arrival</p><small>Install calendar</small></div></div><div className="agenda-item appointment-item"><time>4:15<br/><span>PM</span></time><div><strong>Estimate review · Toni King</strong><p>Video call · 30 min</p><small>Appointment calendar</small></div></div><button className="add-event" onClick={() => show("Event composer opened — demo mode")}>+ Add calendar event</button><div className="calendar-legend"><span><i className="blue-dot"/> Appointment</span><span><i className="orange-dot"/> Install</span></div></aside></section></section> : tab === "Orders" ? <section className="page-stack"><section className="panel page-toolbar"><div><p className="eyebrow">FULFILLMENT PIPELINE</p><h2>Orders & install status.</h2></div><button className="plain-button" onClick={() => show("Order export prepared — demo mode")}>Export orders →</button></section><section className="panel order-table"><div className="order-row order-label"><span>Customer</span><span>Order</span><span>Status</span><span>Install</span><span>Value</span></div>{[["Diaz home","AG-10482","Install scheduled","Oct 12","$12,480"],["Morgan Reed","AG-10477","Deposit received","Oct 15","$9,960"],["Toni King","AG-10469","Proposal sent","Awaiting","$14,200"]].map(([customer, id, status, date, value]) => <button className="order-row" onClick={() => show(`${id} opened — demo mode`)} key={id}><strong>{customer}</strong><span>{id}</span><span className={status === "Install scheduled" ? "status ready" : "status"}>{status}</span><span>{date}</span><b>{value}</b></button>)}</section></section> : <section className="page-stack"><section className="panel page-toolbar"><div><p className="eyebrow">WEEKLY PERFORMANCE</p><h2>Team leaderboard.</h2></div><button className="plain-button" onClick={() => show("Leaderboard period changed to this week")}>This week ⌄</button></section><section className="panel team-board"><div className="team-labels"><span>Rank</span><span>Agent</span><span>Appointments</span><span>Revenue</span><span>Close rate</span></div>{team.map(([rank, name, initial, wins, revenue, rate, color]) => <div className="team-row" key={name}><span className="rank">{rank}</span><div className={`avatar ${color}`}>{initial}</div><strong>{name}</strong><span>{wins}</span><span>{revenue}</span><b>{rate}</b></div>)}</section></section>}
      </section>
      {saleFormOpen && <div className="sale-modal-backdrop"><form className="sale-modal" onSubmit={(event) => { event.preventDefault(); const problem = submitSale({ leadIndex: saleLeadIndex, packageName: salePackage, wifi: saleWifi, security: saleSecurity, installDate, orderNumber }); if (problem) show(problem); }}><div className="sale-modal-heading"><div><p className="eyebrow">CLOSED SALE SUBMISSION</p><h2>Submit a new order.</h2><p>The customer you just called is listed first.</p></div><button type="button" className="close-sale-modal" onClick={() => setSaleFormOpen(false)} aria-label="Close form">×</button></div><label>Customer<select value={saleLeadIndex} onChange={(event) => setSaleLeadIndex(Number(event.target.value))}>{saleContactIndexes.map((index) => <option key={index} value={index}>{leads[index].name} · {leads[index].phone}</option>)}</select></label><div className="sale-contact-card"><strong>{leads[saleLeadIndex].name}</strong><span>{leads[saleLeadIndex].address}</span></div><label>Fiber product<select value={salePackage} onChange={(event) => setSalePackage(event.target.value)}>{["1 Gig", "2 Gig", "5 Gig", "7 Gig"].map((item) => <option key={item}>{item}</option>)}</select></label><div className="add-on-grid"><label className="wifi-choice"><input type="checkbox" checked={saleWifi} onChange={(event) => setSaleWifi(event.target.checked)} /><span><b>Whole Home Wi-Fi</b><small>{isOwner ? `Owner payout only: +$${ownerWifiPay}` : "Added to the order"}</small></span></label><label className="wifi-choice"><input type="checkbox" checked={saleSecurity} onChange={(event) => setSaleSecurity(event.target.checked)} /><span><b>Wi-Fi Security</b><small>Added to the order</small></span></label></div><div className="sale-fields"><label>Install date<input type="date" value={installDate} required onChange={(event) => setInstallDate(event.target.value)} /></label><label>Order number<input value={orderNumber} onChange={(event) => setOrderNumber(event.target.value)} placeholder="AG-10500" /></label></div><p className="submitting-rep">Submitting sales rep: <b>{accountName}</b></p><div className="sale-modal-actions"><button type="button" className="cancel-sale" onClick={() => setSaleFormOpen(false)}>Cancel</button><button type="submit" className="confirm-sale">Submit order</button></div></form></div>}
      {notice && <div className="toast">✓ {notice}</div>}
    </main>
  );
  };

  if (!isPhone) return renderTab();

  return <PhoneApp
    key={accountName}
    tab={tab} setTab={setTab} nav={nav} accountName={accountName} assignedRole={assignedRole}
    leads={leads} assignments={leadAssignments} called={calledLeadIndexes} outcomes={leadOutcomes} dials={dialsToday}
    startCall={(index) => { markCalled(index); countCall(); }} logOutcome={logOutcome}
    appointments={appointments} bookAppointment={(appointment) => setAppointments((items) => [...items, appointment])}
    orders={submittedOrders.map((order) => ({ ...order, status: orderStatusOverrides[order.id] ?? order.status }))} submitSale={submitSale}
    calendarMode={calendarMode} setCalendarMode={setCalendarMode}
    teams={managedTeams}
    assignRep={leadAssignmentRep} setAssignRep={setLeadAssignmentRep} assignCount={leadAssignmentCount} setAssignCount={setLeadAssignmentCount} assignLeads={assignLeads}
    show={show} notice={notice} signOut={signOut} fallback={renderTab}
  />;
}
