"use client";

import { useState } from "react";
import { useWorkspace } from "../workspace";
import { useMotionPage } from "../motion";
import { mobileLines, mobilePlans, mobileRepPay, ownerWifiPay } from "../rules";
import type { MobileSale } from "../rules";
import { newMobileSale } from "../workspace-data";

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

export default function DialerView() {
  const { accountName, isOwner, leads, leadIndex, setLeadIndex, currentLead, calledLeadIndexes, dialing, setDialing, show, rememberCall, countCall, logOutcome, setAppointments, submitSale } = useWorkspace();
  const [saleFormOpen, setSaleFormOpen] = useState(false);
  const [saleLeadIndex, setSaleLeadIndex] = useState(0);
  const [salePackage, setSalePackage] = useState("1 Gig");
  const [saleProduct, setSaleProduct] = useState<"fiber" | "mobile">("fiber");
  const [saleMobile, setSaleMobile] = useState<MobileSale>(newMobileSale);
  const [saleWifi, setSaleWifi] = useState(false);
  const [saleSecurity, setSaleSecurity] = useState(false);
  const [installDate, setInstallDate] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [appointmentFormOpen, setAppointmentFormOpen] = useState(false);
  const [appointmentDate, setAppointmentDate] = useState(new Date().toISOString().slice(0, 10));
  const [appointmentTime, setAppointmentTime] = useState("10:00");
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
  const saleContactIndexes = [leadIndex, ...calledLeadIndexes.filter((index) => index !== leadIndex)];
  const motion = useMotionPage();
  return <>
    <section className="workspace-main" {...motion}>
        <header><div><p className="eyebrow">SATURDAY, OCTOBER 12</p><h1>Dialer</h1><p className="subtitle">Your demo operations workspace.</p></div><div className="header-actions"><button className="icon-button">⌕</button><button className="icon-button has-dot">♧</button><button className="new-lead" onClick={() => show("Lead intake opened — demo mode")}>+ New lead</button></div></header>
        <section className="dialer-page">
          <section className="dialer-card focus-dialer"><div className="dialer-head"><span className="live-dot"/> POWER DIALER · READY <button onClick={() => show("Dialer settings opened")}>⚙</button></div><div className="dialer-lead dialer-lead-large"><div className="avatar blue large">{currentLead.name.split(" ").map(n => n[0]).join("")}</div><div><p>LEAD SCORE {currentLead.score} · {currentLead.pack.toUpperCase()}</p><h3>{currentLead.name}</h3><span>{currentLead.place} · Homeowner · Requested quote</span></div></div><div className="contact-details"><div><small>PHONE</small><strong>{currentLead.phone}</strong></div><div><small>ADDRESS</small><strong>{currentLead.address}</strong></div></div><div className="dialer-actions"><button className="skip" onClick={() => { setLeadIndex((leadIndex + 1) % leads.length); show("Lead skipped — next lead loaded"); }}>Skip lead</button><button className={dialing ? "call active-call" : "call"} onClick={() => { if (!dialing) { rememberCall(); countCall(); } setDialing(!dialing); show(dialing ? "Call ended — outcome saved" : `Calling ${currentLead.name}…`); }}>{dialing ? "End call" : "◌  Click to call"}</button></div></section>
          <section className="panel outcome-panel"><p className="eyebrow">AFTER THE CALL</p><h2>Log an outcome</h2><div className="outcome-actions">{["Booked appointment", "Interested", "No answer", "Not qualified"].map(outcome => <button onClick={() => outcome === "Booked appointment" ? setAppointmentFormOpen(true) : (logOutcome(leadIndex, outcome), show(`${outcome} saved for ${currentLead.name}`))} key={outcome}>{outcome}</button>)}</div>{appointmentFormOpen && <div className="appointment-modal"><form onSubmit={(event) => { event.preventDefault(); setAppointments((items) => [...items, { leadIndex, date: appointmentDate, time: appointmentTime }]); logOutcome(leadIndex, "Booked"); setAppointmentFormOpen(false); show(`Appointment booked for ${currentLead.name}`); }}><div><p className="eyebrow">BOOK APPOINTMENT</p><h3>{currentLead.name}</h3></div><label>Date<input type="date" value={appointmentDate} required onChange={(event) => setAppointmentDate(event.target.value)} /></label><label>Time<input type="time" value={appointmentTime} required onChange={(event) => setAppointmentTime(event.target.value)} /></label><div><button type="button" className="cancel-sale" onClick={() => setAppointmentFormOpen(false)}>Cancel</button><button type="submit" className="confirm-sale">Add to calendar</button></div></form></div>}<button className="submit-sale" onClick={openSaleSubmission}>Submit closed sale →</button></section>
        </section>
    </section>
    {saleFormOpen && <div className="sale-modal-backdrop"><form className="sale-modal" onSubmit={(event) => { event.preventDefault(); const problem = submitSale({ leadIndex: saleLeadIndex, packageName: salePackage, wifi: saleWifi, security: saleSecurity, installDate, orderNumber, mobile: saleProduct === "mobile" ? saleMobile : undefined }); if (problem) show(problem); else setSaleFormOpen(false); }}><div className="sale-modal-heading"><div><p className="eyebrow">CLOSED SALE SUBMISSION</p><h2>Submit a new order.</h2><p>The customer you just called is listed first.</p></div><button type="button" className="close-sale-modal" onClick={() => setSaleFormOpen(false)} aria-label="Close form">×</button></div><label>Customer<select value={saleLeadIndex} onChange={(event) => setSaleLeadIndex(Number(event.target.value))}>{saleContactIndexes.map((index) => <option key={index} value={index}>{leads[index].name} · {leads[index].phone}</option>)}</select></label><div className="sale-contact-card"><strong>{leads[saleLeadIndex].name}</strong><span>{leads[saleLeadIndex].address}</span></div><label>Product<select value={saleProduct} onChange={(event) => setSaleProduct(event.target.value as "fiber" | "mobile")}><option value="fiber">Frontier Fiber</option><option value="mobile">Verizon Mobile</option></select></label>{saleProduct === "fiber" ? <><label>Fiber speed<select value={salePackage} onChange={(event) => setSalePackage(event.target.value)}>{["1 Gig", "2 Gig", "5 Gig", "7 Gig"].map((item) => <option key={item}>{item}</option>)}</select></label><div className="add-on-grid"><label className="wifi-choice"><input type="checkbox" checked={saleWifi} onChange={(event) => setSaleWifi(event.target.checked)} /><span><b>Whole Home Wi-Fi</b><small>{isOwner ? `Owner payout only: +$${ownerWifiPay}` : "Added to the order"}</small></span></label><label className="wifi-choice"><input type="checkbox" checked={saleSecurity} onChange={(event) => setSaleSecurity(event.target.checked)} /><span><b>Wi-Fi Security</b><small>Added to the order</small></span></label></div></> : <MobileFields mobile={saleMobile} onChange={setSaleMobile} />}<div className="sale-fields"><label>Install date<input type="date" value={installDate} required onChange={(event) => setInstallDate(event.target.value)} /></label><label>Order number<input value={orderNumber} onChange={(event) => setOrderNumber(event.target.value)} placeholder="AG-10500" /></label></div><p className="submitting-rep">Submitting sales rep: <b>{accountName}</b></p><div className="sale-modal-actions"><button type="button" className="cancel-sale" onClick={() => setSaleFormOpen(false)}>Cancel</button><button type="submit" className="confirm-sale">Submit order</button></div></form></div>}
  </>;
}
