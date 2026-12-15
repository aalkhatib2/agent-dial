"use client";

import { useWorkspace } from "./workspace";
import { DAILY_DIAL_TARGET as dailyDialTarget, todayKey } from "./rules";

export default function DashboardView() {
  const { nav, accountName, leads, outcomes, leadIndex, setLeadIndex, currentLead, pack, dialing, setDialing, show, setTab, rememberCall, countCall, pending, dialsToday } = useWorkspace();
  const hour = new Date().getHours();
  const greetingPeriod = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const dailyPacePercent = `${Math.min(100, Math.round((dialsToday / dailyDialTarget) * 100))}%`;
  const metrics = [["Dials today", String(dialsToday), "0%", "→"], ["Conversations", "0", "0% connect", "→"], ["Pending installs", String(pending.length), `${pending.filter((order) => order.installDate === todayKey()).length} today`, "→"], ["Potential commission", "$0", "0 installs", "→"]];
  // Only the first five leads show here, so only they get their latest call or order status.
  const trackedLeads = leads.slice(0, 5).map((lead, index) => ({ ...lead, status: outcomes[index] ?? lead.status }));
  return <section className="workspace-main">
        <header><div><p className="eyebrow">SATURDAY, OCTOBER 12</p><h1>{`Good ${greetingPeriod}, ${accountName.split(" ")[0]}.`}</h1><p className="subtitle">{`Today’s target is ${dailyDialTarget} dials.`}</p></div><div className="header-actions"><button className="icon-button">⌕</button><button className="icon-button has-dot">♧</button><button className="new-lead" onClick={() => show("Lead intake opened — demo mode")}>+ New lead</button></div></header>
        <div className="content-grid">
          <div className="primary-column">
            <section className="metric-grid">{metrics.map(([label, value, trend, arrow]) => <article className="metric-card" key={label}><p>{label}</p><div><strong>{value}</strong><span>{arrow} {trend}</span></div><div className="micro-bars no-activity"><i/><i/><i/><i/><i/><i/><i/></div></article>)}</section>

            <section className="panel pacing"><div className="panel-title"><div><p className="eyebrow">DAILY PACING</p><h2>Keep the momentum.</h2></div><button className="plain-button" onClick={() => show("Daily activity report ready")}>View report →</button></div><div className="pace-row"><div className="ring" style={{ background: `conic-gradient(var(--blue) ${dailyPacePercent}, #e8edf4 0)` }}><b>{dialsToday}</b><span>/ {dailyDialTarget}</span></div><div className="pace-copy"><strong>{Math.max(0, dailyDialTarget - dialsToday)} dials to reach today’s target</strong><p>Start dialing to see your pace for today.</p></div><div className="pace-stat"><strong>0:00</strong><span>avg. talk time</span></div></div><div className="progress"><span style={{ width: dailyPacePercent }}/></div><div className="progress-labels"><span>0</span><span>Target {dailyDialTarget}</span></div></section>
            <section className="panel team-performance"><div><p className="eyebrow">TEAM PERFORMANCE · THIS WEEK</p><h2>$0 in total commission</h2></div><div className="team-kpis"><span><b>0%</b> close percent</span><span><b>0%</b> install percent</span>{nav.includes("Team") && <button className="plain-button" onClick={() => setTab("Team")}>View team →</button>}</div></section>

            <section className="panel leads-panel"><div className="panel-title"><div><p className="eyebrow">PRIORITY QUEUE</p><h2>Fresh leads, ready now.</h2></div><button className="plain-button" onClick={() => setTab("Leads")}>See all leads →</button></div><div className="lead-list">{trackedLeads.slice(0, 5).map((lead, i) => <button className="lead-row" onClick={() => { setLeadIndex(i); setTab("Dialer"); }} key={lead.name}><div className={`avatar ${i === 1 ? "violet" : i === 2 ? "green" : "blue"}`}>{lead.name.split(" ").map(n => n[0]).join("")}</div><div className="lead-person"><strong>{lead.name}</strong><span>{lead.place} · {lead.time}</span></div><span className="pack-pill">{lead.pack}</span><span className="score">{lead.score}</span><span className={`status ${["Ready", "Installed"].includes(lead.status) ? "ready" : ""}`}>{lead.status}</span><span>›</span></button>)}</div></section>
          </div>

          <aside className="right-column">
            <section className="dialer-card"><div className="dialer-head"><span className="live-dot"/> SIMULATED DIALER <button onClick={() => show("Dialer settings opened")}>⚙</button></div><div className="dialer-lead"><div className="avatar blue large">{currentLead.name.split(" ").map(n => n[0]).join("")}</div><div><p>UP NEXT · {pack.toUpperCase()}</p><h3>{currentLead.name}</h3><span>{currentLead.place}</span></div></div><div className="phone-number">{currentLead.phone}</div><div className="dialer-actions"><button className="skip" onClick={() => { setLeadIndex((leadIndex + 1) % leads.length); show("Lead skipped — next lead loaded"); }}>Skip</button><button className={dialing ? "call active-call" : "call"} onClick={() => { if (!dialing) { rememberCall(); countCall(); } setDialing(!dialing); show(dialing ? "Call ended — outcome saved" : `Calling ${currentLead.name}…`); }}>{dialing ? "End call" : "◌  Start call"}</button></div><div className="call-note"><span>⌁</span><p><b>Address</b><br/>{currentLead.address}</p></div></section>
            <section className="panel appointments"><div className="panel-title"><div><p className="eyebrow">TODAY</p><h2>Appointments</h2></div><button className="plain-button" onClick={() => setTab("Calendar")}>Open calendar →</button></div><div className="appointment"><b>10:30</b><span className="appointment-dot blue-dot"/><div><strong>Site visit · Morgan Reed</strong><p>Appointment calendar</p></div></div><div className="appointment"><b>2:00</b><span className="appointment-dot orange-dot"/><div><strong>Install window · Diaz home</strong><p>Install calendar</p></div></div><button className="add-event" onClick={() => show("Event composer opened — demo mode")}>+ Add event</button></section>
          </aside>
        </div>
  </section>;
}
