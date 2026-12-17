"use client";

import { useWorkspace } from "../workspace";
import { Count, useMotionPage } from "../motion";
import { overrideRate, stackPayout, teamCompensation, teamLeaders } from "../rules";

const payPlans = {
  Owner: [["1 Gig", "$500"], ["2 Gig", "$525"], ["5 Gig", "$550"], ["7 Gig", "$575"]],
  "Sales Rep": [["1 Gig", "$150"], ["2 Gig", "$200"], ["5 Gig", "$250"], ["7 Gig", "$300"]],
};

/** Owners see every team's finances, team leaders their own override, and reps their pay plan. */
export default function CompensationView() {
  const { isOwner, isTeamLeader } = useWorkspace();
  if (isTeamLeader) return <LeaderCompensation />;
  if (isOwner) return <OwnerCompensation />;
  return <PayPlans />;
}

function OwnerCompensation() {
  const { managedTeams: teams, submittedOrders: orders, selectedTeam, setSelectedTeam } = useWorkspace();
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
  const motion = useMotionPage();
  return <section className="workspace-main" {...motion}><header><div><p className="eyebrow">COMPENSATION VIEW</p><h1>Team override finances.</h1><p className="subtitle">Overrides are based on team-member installs only—not the leader’s own sales.</p></div></header><section className="team-switcher">{teamsData.map((team) => <button key={team.name} className={team.name === teamData.name ? "selected" : ""} onClick={() => setSelectedTeam(team.name)}><span>{team.name}</span><small><Count value={money(team.compensationTotal)} /> commission</small></button>)}</section><section className="leader-banner"><div><p className="eyebrow">TEAM LEADER · {leader.toUpperCase() || "UNASSIGNED"}</p><h2><Count value={teamMemberInstalls} /> team-member installs eligible for override</h2><p>The leader’s {leaderInstalls} personal installs are excluded from their team override calculation.</p></div><div><small>TEAM OVERRIDE PAYOUT</small><strong><Count value={money(teamOverride)} /></strong><span>{overrideRate ? `${money(overrideRate)} × ${teamMemberInstalls} team installs` : "Override unlocks at 60 team installs"}</span></div></section><section className="finance-kpis"><article><p>Stack payout</p><strong><Count value={money(stackTotal)} /></strong><span>Owner payout for this team’s orders</span></article><article><p>Rep compensation paid</p><strong><Count value={money(repPayout)} /></strong><span>Personal sales compensation</span></article><article><p>Team override payout</p><strong><Count value={money(teamOverride)} /></strong><span>Team-member installs only</span></article><article className="profit-card"><p>AGENT profit</p><strong><Count value={money(grossProfit)} /></strong><span>Stack payout less rep payouts and team override</span></article></section><section className="panel rep-comp-table"><div className="panel-title"><div><p className="eyebrow">INDIVIDUAL REP PAYOUTS</p><h2>Completed installs & compensation.</h2></div><span className="table-note">Leader override excludes personal installs</span></div><div className="rep-comp-head"><span>Sales rep</span><span>Completed installs</span><span>Compensation paid</span></div>{rows.map(({ name, installCount, payout: compensation }, index) => <div className="rep-comp-row" key={name}><div><span className="rank">0{index + 1}</span><div className={`avatar ${index === 1 ? "violet" : index === 2 ? "orange" : "blue"}`}>{name.split(" ").map((part) => part[0]).join("")}</div><strong>{name}{name === leader && <small>Team leader · personal installs excluded</small>}</strong></div><b><Count value={installCount} /></b><strong><Count value={money(compensation)} /></strong></div>)}</section></section>;
}

function LeaderCompensation() {
  const { managedTeams, accountName, submittedOrders } = useWorkspace();
    const leaderTeam = managedTeams.find((team) => team.reps.includes(accountName));
    const { rows, installs, leaderInstalls, compensationTotal, overrideTotal } =
      teamCompensation(leaderTeam?.reps ?? [], accountName, submittedOrders);
    const eligibleInstalls = installs - leaderInstalls;
    const money = (amount: number) => `$${amount.toLocaleString()}`;
    const motion = useMotionPage();
    return <section className="workspace-main" {...motion}><header><div><p className="eyebrow">TEAM LEADER COMPENSATION</p><h1>{leaderTeam?.name ?? "Unassigned team"} compensation.</h1><p className="subtitle">Team payout and override amounts for your team.</p></div></header><section className="leader-banner"><div><p className="eyebrow">YOUR TEAM OVERRIDE</p><h2><Count value={eligibleInstalls} /> eligible team installs</h2><p>Your {leaderInstalls} personal installs are excluded from the team override.</p></div><div><small>TOTAL OVERRIDE</small><strong><Count value={money(overrideTotal)} /></strong><span>{`${money(overrideRate)} × ${eligibleInstalls} team installs`}</span></div></section><section className="finance-kpis"><article><p>Team installs</p><strong><Count value={installs} /></strong><span>Completed installs</span></article><article><p>Team compensation paid</p><strong><Count value={money(compensationTotal)} /></strong><span>Rep compensation only</span></article><article><p>Your override rate</p><strong><Count value={money(overrideRate)} /></strong><span>Per eligible team install</span></article></section><section className="panel rep-comp-table leader-payouts"><div className="panel-title"><div><p className="eyebrow">TEAM REP COMPENSATION</p><h2>Installs & payouts.</h2></div><span className="table-note">Completed installs only</span></div><div className="rep-comp-head"><span>Sales rep</span><span>Installs</span><span>Rep pay</span><span>Your override</span></div>{rows.map(({ name, installCount, payout, override }, index) => <div className="rep-comp-row" key={name}><div><span className="rank">0{index + 1}</span><div className={`avatar ${index === 1 ? "violet" : index === 2 ? "orange" : "blue"}`}>{name.split(" ").map((part) => part[0]).join("")}</div><strong>{name}{name === accountName && <small>Personal installs excluded</small>}</strong></div><b><Count value={installCount} /></b><strong><Count value={money(payout)} /></strong><strong><Count value={money(override)} /></strong></div>)}</section></section>;
  }

function PayPlans() {
  const { accountName, assignedRole } = useWorkspace();
    const motion = useMotionPage();
    return <section className="workspace-main" {...motion}><header><div><p className="eyebrow">COMPENSATION</p><h1>Pay plans.</h1><p className="subtitle">Signed in as {accountName} · {assignedRole}</p></div></header><section className="role-callout"><div><p className="eyebrow">ASSIGNED ROLE</p><h2>{assignedRole}</h2><p>Your completed sale payout is determined by the selected package. Whole Home Wi-Fi does not add to rep or team leader pay.</p></div><span>AGENT DIAL<br/><b>DEMO PLAN</b></span></section><section className="pay-plan-grid">{Object.entries(payPlans).map(([role, tiers]) => <article className="panel pay-plan" key={role}><p className="eyebrow">{role === "Owner" ? "OWNER PLAN" : "SALES REP PLAN"}</p><h2>{role}</h2><div>{tiers.map(([tier, value]) => <span key={tier}><b>{tier}</b><strong><Count value={value} /></strong></span>)}</div>{role === "Owner" && <p className="wifi-pay">+ $45 Whole Home Wi-Fi add-on</p>}</article>)}</section></section>;
  }
