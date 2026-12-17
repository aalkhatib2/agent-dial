"use client";

import { useWorkspace } from "../workspace";
import { Count, useMotionPage } from "../motion";
import { elevatedLabel } from "../elevated";
import { formatMoney, orderProfit, orderWeek, sellerPayout, todayKey, weekLabel, weekStart } from "../rules";

export default function OrdersView() {
  const { show, submittedOrders, accountName, assignedRole } = useWorkspace();
  const isOwner = assignedRole === "Owner";
  const thisWeek = weekStart(todayKey());
  const thisWeekLabel = weekLabel(thisWeek);
  const weekOrders = submittedOrders
    .filter((order) => (isOwner || order.rep === accountName) && orderWeek(order) === thisWeek);
  const payableOrders = weekOrders.filter((order) => order.status !== "Canceled");
  const toBePaidOut = payableOrders.reduce((sum, order) => sum + sellerPayout(order), 0);
  const weekProfit = payableOrders.reduce((sum, order) => sum + orderProfit(order), 0);
  const statusClass = (status: string) => status === "Installed" ? "status ready" : "status";
  const motion = useMotionPage();
  return <section className="workspace-main" {...motion}><header><div><p className="eyebrow">THIS WEEK · {thisWeekLabel.toUpperCase()}</p><h1>Orders.</h1><p className="subtitle">{isOwner ? "Every order submitted this week, the commission due, and AGENT profit." : "Orders you submitted this week and the commission you are due."}</p></div></header>
    <section className="payout-total"><div><p className="eyebrow">{isOwner ? "COMMISSION TO BE PAID OUT THIS WEEK" : "YOUR COMMISSION TO BE PAID OUT THIS WEEK"}</p><strong><Count value={formatMoney(toBePaidOut)} /></strong><span>{payableOrders.length} order{payableOrders.length === 1 ? "" : "s"} this week</span></div><i>DUE</i></section>
    <section className="panel order-payouts">
      {isOwner ? <div className="owner-order-head"><span>Sold by</span><span>Customer</span><span>Package</span><span>Status</span><span>To be paid</span><span>Profit</span></div> : <div className="rep-only-head"><span>Customer / order</span><span>Package</span><span>Status</span><span>To be paid</span></div>}
      {weekOrders.map((order) => {
        const canceled = order.status === "Canceled";
        const details = <><div><strong>{order.customer}</strong><small>{order.id} · Install {order.install}{order.elevated && ` · ${elevatedLabel(order.elevated)}`}</small></div><div><b>{order.packageName}</b>{order.wifi && <small>+ Whole Home Wi-Fi</small>}</div><span className={statusClass(order.status)}>{order.status}</span><strong className="rep-pay"><Count value={formatMoney(canceled ? 0 : sellerPayout(order))} /></strong></>;
        return <button className={isOwner ? "owner-order-row" : "rep-only-row"} key={order.id} onClick={() => show(`${order.id} opened — demo mode`)}>{isOwner && <span>{order.rep}</span>}{details}{isOwner && <strong className="order-profit"><Count value={formatMoney(canceled ? 0 : orderProfit(order))} /></strong>}</button>;
      })}
      {!weekOrders.length && <div className="empty-calendar"><span>○</span><p>No orders this week yet. Submit a closed sale from the Dialer and it will appear here.</p></div>}
    </section>
    {isOwner && <section className="agent-commission-summary"><div><p>Orders this week</p><strong><Count value={payableOrders.length} /></strong><span>Submitted {thisWeekLabel}</span></div><div><p>AGENT profit this week</p><strong><Count value={formatMoney(weekProfit)} /></strong><span>Stack payout less rep payout</span></div></section>}
  </section>;
}
