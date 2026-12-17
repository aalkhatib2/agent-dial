"use client";

/* Motion for AGENT Dial: the helpers every screen uses.
   Rules: only transform, opacity and clip-path move; nothing waits on an
   animation before it can be clicked; a page settles in about a second; and
   with reduced motion turned on, everything shows its final state at once. */

import { gsap } from "gsap";
import { useLayoutEffect, useRef } from "react";
import type { ReactNode, RefObject } from "react";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- 1. Sliding highlight: the sidebar pill and tab underlines ---------- */

type Edges = { l: number; t: number; r: number; b: number };
type Highlight = HTMLElement & { __edges?: Edges };
type HighlightOptions = { underline?: number; radius?: number; instant?: boolean };

const insetOf = ({ l, t, r, b }: Edges, radius: number) => `inset(${t}px ${r}px ${b}px ${l}px round ${radius}px)`;

/** How far each edge of `target` sits from the matching edge of `box`. */
function edgesWithin(box: HTMLElement, target: HTMLElement, underline: number): Edges {
  const outer = box.getBoundingClientRect();
  const inner = target.getBoundingClientRect();
  const l = inner.left - outer.left;
  const t = inner.top - outer.top;
  const r = outer.width - (l + inner.width);
  const b = outer.height - (t + inner.height);
  // An underline keeps only a strip along the bottom of the target.
  return underline ? { l, r, b, t: outer.height - b - underline } : { l, t, r, b };
}

/** Moves a highlight that covers its whole parent onto `target` by stretching its
 *  clip-path: the leading edge goes first (0.36s), the trailing edge follows (0.55s).
 *  Its edges live on the element, so a click mid-slide carries on from where it is. */
export function slideHighlight(el: Highlight, target: HTMLElement, { underline = 0, radius = 9, instant = false }: HighlightOptions = {}) {
  const box = el.parentElement;
  if (!box) return;
  const to = edgesWithin(box, target, underline);
  const round = underline ? underline / 2 : radius;
  const from = el.__edges;
  if (from) gsap.killTweensOf(from);
  if (!from || instant || prefersReducedMotion()) {
    el.__edges = { ...to };
    gsap.set(el, { clipPath: insetOf(to, round), opacity: 1 });
    return;
  }
  // Moving down (or right) leads with the bottom (or right) edge.
  const vertical = Math.abs(to.t - from.t) >= Math.abs(to.l - from.l);
  const forward = vertical ? to.t > from.t : to.l > from.l;
  const [lead, trail]: (keyof Edges)[] = vertical ? (forward ? ["b", "t"] : ["t", "b"]) : (forward ? ["r", "l"] : ["l", "r"]);
  const sides = vertical ? { l: to.l, r: to.r } : { t: to.t, b: to.b };
  const paint = () => { gsap.set(el, { clipPath: insetOf(from, round), opacity: 1 }); };
  gsap.to(from, { [lead]: to[lead], ...sides, duration: 0.36, ease: "power3.out", onUpdate: paint });
  gsap.to(from, { [trail]: to[trail], duration: 0.55, ease: "power3.inOut", onUpdate: paint });
}

/** Keeps the highlight `ref` on the item matching `selector` in the same parent,
 *  sliding whenever `active` changes and snapping into place when sizes change. */
// Where remembered highlights last were, so one that is drawn again carries on from there.
const lastEdges = new Map<string, Edges>();

export function useSlidingHighlight(ref: RefObject<HTMLElement | null>, active: string, selector: string, underline = 0, radius = 9, remember = "") {
  useLayoutEffect(() => {
    const el = ref.current as Highlight | null;
    const target = el?.parentElement?.querySelector<HTMLElement>(selector);
    if (!el) return;
    const last = remember ? lastEdges.get(remember) : undefined;
    if (!el.__edges && last) el.__edges = { ...last };
    if (target) slideHighlight(el, target, { underline, radius });
    else gsap.set(el, { opacity: 0 });
    if (remember && el.__edges) lastEdges.set(remember, el.__edges);
  }, [ref, active, selector, underline, radius, remember]);

  useLayoutEffect(() => {
    const el = ref.current as Highlight | null;
    const box = el?.parentElement;
    if (!el || !box) return;
    const snap = () => {
      const target = box.querySelector<HTMLElement>(selector);
      if (target) slideHighlight(el, target, { underline, radius, instant: true });
    };
    const observer = new ResizeObserver(snap);
    observer.observe(box);
    window.addEventListener("resize", snap);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", snap);
      if (el.__edges) gsap.killTweensOf(el.__edges);
    };
  }, [ref, selector, underline, radius]);
}

/* ---------- 2. Page changes ---------- */

/** What moves on a page, by kind. A screen joins in by calling usePageMotion. */
const tableRows = ".owner-order-head, .owner-order-row, .rep-only-head, .rep-only-row, .install-team-head, .install-team-row, .install-rank-head, .install-rank-row, .member-head, .member-row, .rep-comp-head, .rep-comp-row";
type Kit = { title: string; header: string; cards: string; items: string; bars: string; meters: string; badges: string; cells: string };
const desktop: Kit = {
  title: ":scope > header h1",
  header: ":scope > header .eyebrow, :scope > header .subtitle, :scope > header .header-actions",
  // Each box on the page; a box inside another box moves with it.
  cards: [".metric-card", ".panel", ".dialer-card", ".payout-total", ".agent-commission-summary > div", ".agent-total", ".team-switcher > button",
    ".calendar-switch > button", ".team-scorecard > article", ".leader-banner", ".finance-kpis > article", ".role-callout"].join(", "),
  // Lists and groups inside a box, which follow it in.
  items: [".lead-row", ".appointment", ".add-event", ".pace-row > *", ".team-kpis > *", ".progress-labels", ".dialer-lead", ".phone-number",
    ".dialer-actions", ".call-note", ".contact-details", ".outcome-actions > button", ".submit-sale", ".agenda-item", ".activity-list > p",
    ".operation-order", ".operation-filters", ".assignment-controls", ".lead-import", ".assignment-summary > span", ".editable-team-list > div",
    ".pay-plan > div > span", ".team-manager-controls"].join(", "),
  bars: ".micro-bars i",
  meters: ".progress > span",
  badges: ".metric-card div > span",
  // Table and calendar cells, which fill in along the diagonals.
  cells: `.month-grid > *, :is(${tableRows}) > *`,
};
/** The phone layout stacks its boxes, so they rise in from the top down. Its bars
 *  lie on their side, so they grow from the left like meters. */
const phone: Kit = {
  title: ":scope > :is(.ph-head, .ph-title, .ph-form-head) h1",
  header: ":scope > .ph-brand, :scope > :is(.ph-head, .ph-title) p, :scope > .ph-call-head",
  cards: [":scope > :not(.ph-head, .ph-title, .ph-brand, .ph-form-head, .ph-call-head, .ph-group, .ph-call, .ph-after, .ph-call-empty, dialog)",
    ":scope > .ph-group > *", ":scope > :is(.ph-call, .ph-after, .ph-call-empty) > *"].join(", "),
  items: [".ph-rows > *", ".ph-leads > *", ".ph-bars > *", ".ph-rates > *", ".ph-stats > *", ".ph-lines > div", ".ph-days > button",
    ".ph-filters > button", ".ph-faq > details", ".ph-reps > button", ".ph-movers > div", ".ph-plans > button", ".ph-addons > label",
    ".ph-call dl > div", ".ph-call-actions > *", ".ph-key > span", ".ph-order-top", ".ph-order-foot", ".ph-steps"].join(", "),
  bars: "",
  meters: ".ph-track > i, .ph-meter > i, .ph-split > i, .ph-bars i, .ph-steps i.on",
  badges: ".ph-chip, .ph-filters button > span, .ph-days i.on",
  cells: ".ph-table tr > *",
};
// Long lists only animate what's near the top; the rest is simply there.
const maxItems = 14;
const maxCells = 160;

/** Fades the page out (0.1s) while `go` opens the next one, so nothing waits on the fade. */
export function leavePage(go: () => void) {
  const page = document.querySelector<HTMLElement>(".app-shell > .workspace-main[data-motion], .ph > .ph-main[data-motion]");
  go();
  if (!page || prefersReducedMotion()) return;
  gsap.to(page, { opacity: 0, duration: 0.1, ease: "power1.out", overwrite: true });
  // If this page is still here (the address didn't change), bring it back.
  window.setTimeout(() => { if (page.isConnected) gsap.to(page, { opacity: 1, duration: 0.15, overwrite: true }); }, 900);
}

/** Top row first, then left to right, the way the page is read. */
function inReadingOrder(nodes: Iterable<Element>) {
  const boxes = [...nodes].map((el) => ({ el: el as HTMLElement, box: el.getBoundingClientRect() }))
    .filter(({ el }, _, all) => !all.some((other) => other.el !== el && other.el.contains(el)))
    .sort((a, b) => a.box.top - b.box.top);
  const rows: typeof boxes[] = [];
  for (const entry of boxes) {
    const row = rows.at(-1);
    if (row && entry.box.top - row[0].box.top < 24) row.push(entry);
    else rows.push([entry]);
  }
  return rows.flatMap((row) => row.sort((a, b) => a.box.left - b.box.left).map(({ el }) => el));
}

/** Delay for each cell so a grid fills in along its diagonals, top left first. */
function diagonal(cells: HTMLElement[], total = 0.4) {
  const boxes = cells.map((cell) => cell.getBoundingClientRect());
  const lefts = [...new Set(boxes.map((box) => Math.round(box.left / 8)))].sort((a, b) => a - b);
  const tops = [...new Set(boxes.map((box) => Math.round(box.top / 8)))].sort((a, b) => a - b);
  const steps = boxes.map((box) => lefts.indexOf(Math.round(box.left / 8)) + tops.indexOf(Math.round(box.top / 8)));
  const each = total / Math.max(1, Math.max(...steps));
  return (index: number) => steps[index] * each;
}

/** Runs a page's entrance once, when it opens: the title rises out of a mask, then
 *  cards rise 12px and fade in left to right, then what's inside them. Bars grow
 *  from the bottom, meters from the left, and badges pop in last. */
// Page entrances settle in about half a second.
export function usePageMotion(ref: RefObject<HTMLElement | null>, parts: Kit = desktop) {
  useLayoutEffect(() => {
    const page = ref.current;
    if (!page || prefersReducedMotion()) return;
    const context = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      const done = "transform,opacity,clipPath";

      // The mask is the title's own bottom edge: the text slides up through it.
      const title = page.querySelector(parts.title);
      if (title) tl.fromTo(title, { yPercent: 100, clipPath: "inset(0% 0% 100% 0%)" }, { yPercent: 0, clipPath: "inset(0% 0% 0% 0%)", duration: 0.35, clearProps: done }, 0);
      const header = page.querySelectorAll(parts.header);
      if (header.length) tl.from(header, { y: 6, opacity: 0, duration: 0.25, stagger: 0.03, clearProps: done }, 0.03);

      const cards = inReadingOrder(page.querySelectorAll(parts.cards));
      const gap = cards.length > 1 ? Math.min(0.03, 0.2 / (cards.length - 1)) : 0;
      const all = (card: Element, selector: string) => (selector ? [...card.querySelectorAll<HTMLElement>(selector)] : []);
      cards.forEach((card, index) => {
        const at = 0.05 + index * gap;
        tl.from(card, { y: 12, opacity: 0, duration: 0.3, clearProps: done }, at);
        const items = all(card, parts.items).slice(0, maxItems);
        if (items.length) tl.from(items, { y: 8, opacity: 0, duration: 0.22, stagger: Math.min(0.02, 0.12 / items.length), clearProps: done }, at + 0.05);
        const bars = all(card, parts.bars);
        if (bars.length) tl.from(bars, { scaleY: 0, transformOrigin: "50% 100%", duration: 0.3, stagger: 0.02, clearProps: done }, at + 0.06);
        const meters = all(card, parts.meters);
        if (meters.length) tl.from(meters, { scaleX: 0, transformOrigin: "0% 50%", duration: 0.4, clearProps: done }, at + 0.05);
        const badges = all(card, parts.badges);
        if (badges.length) tl.from(badges, { scale: 0.6, opacity: 0, duration: 0.2, ease: "back.out(2.2)", clearProps: done }, at + 0.22);
        const cells = all(card, parts.cells).slice(0, maxCells);
        if (cells.length) tl.from(cells, { opacity: 0, duration: 0.2, stagger: diagonal(cells, 0.3), clearProps: done }, at + 0.06);
      });
    }, page);
    return () => context.revert();
  }, [ref, parts]);
}

/** For a screen's main section: `<section className="workspace-main" {...useMotionPage()}>`. */
export function useMotionPage() {
  const ref = useRef<HTMLElement>(null);
  usePageMotion(ref);
  return { ref, "data-motion": "" };
}

/** A phone screen's main area. Key it by what is on screen so each new screen runs its entrance. */
export function PhoneMain({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  usePageMotion(ref, phone);
  return <main className="ph-main" ref={ref} data-motion="">{children}</main>;
}

/* ---------- 3. Numbers ---------- */

/** Splits "$11,158", "4.1k" or "90.7%" into its number and a way to print any
 *  other number the same way. */
function parseFigure(text: string) {
  const match = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/.exec(text);
  if (!match) return null;
  const [, before, digits, after] = match;
  const decimals = digits.split(".")[1]?.length ?? 0;
  const grouping = digits.includes(",");
  const value = Number(digits.replace(/,/g, ""));
  const print = (n: number) => before + n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: grouping }) + after;
  return { value, print };
}

/** A figure that counts up to its value over 0.8s, keeping its format. Later
 *  changes count from the value on screen, never from zero. */
export function Count({ value }: { value: string | number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef<number | null>(null);
  const text = String(value);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const figure = parseFigure(text);
    const start = shown.current ?? 0;
    if (!figure || prefersReducedMotion() || start === figure.value) {
      el.textContent = text;
      shown.current = figure?.value ?? null;
      return;
    }
    const state = { n: start };
    el.textContent = figure.print(start);
    const tween = gsap.to(state, {
      n: figure.value, duration: 0.8, ease: "power3.out",
      onUpdate: () => { shown.current = state.n; el.textContent = figure.print(state.n); },
      onComplete: () => { shown.current = figure.value; el.textContent = text; },
    });
    return () => { tween.kill(); };
  }, [text]);
  return <span ref={ref} className="count" />;
}
