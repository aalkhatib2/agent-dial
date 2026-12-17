"use client";

import { useState } from "react";
import { useWorkspace } from "../workspace";
import { useMotionPage } from "../motion";
import { AccountsPanel } from "../accounts";
import { RepSearchPicker } from "../rep-search";
import { allReps } from "../workspace-data";
import { orderStatuses, shortDay, todayKey } from "../rules";
import type { Order } from "../rules";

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

export default function OperationsView() {
  const { live, me, accounts, loadLive, accountName, assignedRole, submittedOrders, updateStatus, leadHistory, notifications, setNotifications, show, managedTeams, setManagedTeams, teamAssignmentRep, setTeamAssignmentRep, teamAssignmentTarget, setTeamAssignmentTarget } = useWorkspace();
  const repAssignment = assignedRole === "Owner" && <RepAssignment managedTeams={managedTeams} setManagedTeams={setManagedTeams}
    assignmentRep={teamAssignmentRep} setAssignmentRep={setTeamAssignmentRep} assignmentTeam={teamAssignmentTarget} setAssignmentTeam={setTeamAssignmentTarget} onRepAssigned={(message) => { show(message); setNotifications((items) => [message, ...items]); }} />;
  const accountsPanel = live && me ? <AccountsPanel accounts={accounts} me={me.username} reload={() => loadLive(me)} show={show} /> : null;
  const isOwner = assignedRole === "Owner";
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [rescheduling, setRescheduling] = useState<string | null>(null);
  const orders = submittedOrders.filter((order) => isOwner || order.rep === accountName).filter((order) => (statusFilter === "All" || order.status === statusFilter) && `${order.customer} ${order.rep} ${order.id}`.toLowerCase().includes(search.toLowerCase()));
  const motion = useMotionPage();
  return <section className="workspace-main" {...motion}><header><div><p className="eyebrow">OPERATIONS CENTER</p><h1>Workflow tools.</h1><p className="subtitle">Track fulfillment, assignments, and team activity.</p></div>{isOwner && <button className="new-lead" onClick={() => show("Payroll report exported — demo mode")}>Export payroll report</button>}</header>
    {isOwner && <section className="panel team-manager">
      <div><p className="eyebrow">TEAM SETUP</p><h2>Assign a rep to a team</h2></div>
      {repAssignment}
    </section>}
    {isOwner && accountsPanel}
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
    ) : <span className={order.status === "Installed" ? "status ready" : "status"}>{order.status}</span>}</div>)}{!orders.length && <div className="empty-calendar"><span>○</span><p>{submittedOrders.length ? "No orders match these filters." : "Submitted orders will appear here."}</p></div>}</article><article className="panel"><div className="panel-title"><div><p className="eyebrow">NOTIFICATIONS</p><h2>Recent activity.</h2></div></div><div className="activity-list">{notifications.map((item, index) => <p key={`${item}-${index}`}><i/> {item}</p>)}</div><div className="panel-title operations-history-title"><div><p className="eyebrow">LEAD ASSIGNMENT HISTORY</p><h2>Latest changes.</h2></div></div><div className="activity-list">{leadHistory.length ? leadHistory.map((item, index) => <p key={`${item}-${index}`}><i/> {item}</p>) : <p className="muted-activity">No lead assignments yet.</p>}</div></article></section></section>;
}
