"use client";

import { useWorkspace } from "../workspace";
import { Count, useMotionPage } from "../motion";
import { formatMoney, orderProfit, sellerPayout } from "../rules";
import type { Order } from "../rules";

export default function TeamView() {
  const { managedTeams, selectedTeam, setSelectedTeam, isOwner, ownerAllTeams, setOwnerAllTeams, submittedOrders, show, callsMade } = useWorkspace();
  const motion = useMotionPage();
    const selected = managedTeams.find((item) => item.name === selectedTeam) ?? managedTeams[0];
    const showAll = isOwner && ownerAllTeams;
    // Live (not canceled) orders drive every number on this page.
    const liveOrders = submittedOrders.filter((order) => order.status !== "Canceled");
    const ordersFor = (reps: string[]) => liveOrders.filter((order) => reps.includes(order.rep));
    const sumPay = (orders: Order[]) => orders.reduce((sum, order) => sum + sellerPayout(order), 0);
    // Install % counts only decided orders: Installed / (Installed + Canceled).
    // Pending and missed installs are left out, so it reads from every submitted order, not liveOrders.
    const decidedFor = (reps: string[]) => submittedOrders.filter((order) => reps.includes(order.rep));
    const installRate = (orders: Order[]) => { const installed = orders.filter((order) => order.status === "Installed").length; const decided = installed + orders.filter((order) => order.status === "Canceled").length; return decided ? `${Math.round(installed / decided * 100)}%` : "–"; };
    const viewReps = showAll ? managedTeams.flatMap((team) => team.reps) : selected.reps;
    const viewOrders = showAll ? liveOrders : ordersFor(selected.reps);
    const teamOf = (rep: string) => managedTeams.find((team) => team.reps.includes(rep))?.name ?? "Unassigned";
    const payingOut = sumPay(viewOrders);
    const agentProfit = viewOrders.reduce((sum, order) => sum + orderProfit(order), 0);
    // Close percent is sales per dial.
    const closeRate = (reps: string[]) => {
      const dials = reps.reduce((sum, rep) => sum + (callsMade[rep] ?? 0), 0);
      return dials ? `${((ordersFor(reps).length / dials) * 100).toFixed(1)}%` : "0%";
    };
    return <section className="workspace-main" {...motion}><header><div><p className="eyebrow">WEEKLY PERFORMANCE</p><h1>Team performance.</h1><p className="subtitle">{showAll ? "AGENT as a whole: every team added together." : "Compare team outcomes and individual contribution."}</p></div><div className="header-actions"><button className="plain-button" onClick={() => show("Weekly report prepared — demo mode")}>Export report →</button></div></header><section className="team-switcher">{isOwner && <button className={showAll ? "selected" : ""} onClick={() => setOwnerAllTeams(true)}><span>AGENT · All teams</span><small><Count value={formatMoney(sumPay(liveOrders))} /> commission</small></button>}{managedTeams.map((item) => <button key={item.id} className={!showAll && selected.id === item.id ? "selected" : ""} onClick={() => { setOwnerAllTeams(false); setSelectedTeam(item.name); }}><span>{item.name}</span><small><Count value={formatMoney(sumPay(ordersFor(item.reps)))} /> commission</small></button>)}</section><section className="team-scorecard"><article><p>Total commission</p><strong><Count value={formatMoney(payingOut)} /></strong><span>This week</span></article><article className="team-total"><p>Sold appointments</p><strong><Count value={viewOrders.length} /></strong><span>{showAll ? "All teams combined" : "Team total"}</span></article><article><p>Close percent</p><strong><Count value={closeRate(viewReps)} /></strong><span>Qualified leads → orders</span></article><article><p>Install percent</p><strong><Count value={installRate(showAll ? submittedOrders : decidedFor(selected.reps))} /></strong><span>Installed ÷ (installed + canceled)</span></article><article><p>Amount of reps</p><strong><Count value={viewReps.length} /></strong><span>{showAll ? `Across ${managedTeams.length} teams` : "On this team"}</span></article></section>{showAll && <section className="team-scorecard agent-money"><article><p>Paying out</p><strong><Count value={formatMoney(payingOut)} /></strong><span>Owed to reps and leaders</span></article><article className="team-total"><p>AGENT profit</p><strong><Count value={formatMoney(agentProfit)} /></strong><span>Stack payout less rep payout</span></article></section>}<section className="panel team-members"><div className="panel-title"><div><p className="eyebrow">{showAll ? "AGENT · ALL TEAMS" : selected.name.toUpperCase()} · INDIVIDUAL PERFORMANCE</p><h2>Who is driving the numbers.</h2></div><button className="plain-button" onClick={() => show("Team filters opened — demo mode")}>This week ⌄</button></div><div className="member-head"><span>Agent</span><span>Commission</span><span>Close %</span><span>Install %</span></div>{viewReps.map((name, index) => <div className="member-row" key={name}><div><span className="rank">{String(index + 1).padStart(2, "0")}</span><div className={`avatar ${index % 3 === 1 ? "violet" : index % 3 === 2 ? "orange" : "blue"}`}>{name.split(" ").map((part) => part[0]).join("")}</div><strong>{name}{showAll && <small className="member-team">{teamOf(name)}</small>}</strong></div><span><Count value={formatMoney(sumPay(ordersFor([name])))} /></span><b><Count value={closeRate([name])} /></b><b><Count value={installRate(decidedFor([name]))} /></b></div>)}</section></section>;
  }
