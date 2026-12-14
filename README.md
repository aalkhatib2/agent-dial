# AGENT Dial

AGENT Dial is a demo sales-operations portal for managing lead distribution,
dialing, appointments, submitted orders, installs, payouts, teams, and
install-based leaderboards.

This project was built as an interactive local preview with demo data only. It
does not connect to a live CRM, phone provider, payroll system, or calendar.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

To verify a production build:

```bash
npm run build
```

## Demo accounts

| Role | Username | Password | Access |
| --- | --- | --- | --- |
| Owner / Admin | `Agent` | `000` | Full order, payout, team, compensation, and lead-assignment access. |
| Sales Rep | `roniel` | `000` | Personal lead queue, dialer, orders, payouts, calendars, and leaderboard. |
| Sales Team Leader | `marcus` | `000` | Team compensation, personal $300 deal rate, and $25 eligible-team-install override. |

## Features built in this session

- Role-aware login and navigation.
- Simulated dialer with lead contact details and click-to-call behavior.
- Closed-sale submission flow with package, Whole Home Wi-Fi, Wi-Fi Security,
  install date, order number, and assigned selling rep.
- Split calendar with separate **Appointments** and **Scheduled installs**
  views. Dialer appointments and submitted-order install dates populate their
  respective views.
- Owner lead assignment controls and Sales Rep lead queues with a live
  “leads left to call” count.
- Role-specific compensation:
  - Owner: $500 / $525 / $550 / $575 package grid.
  - Sales Rep: $150 / $200 / $250 / $300 package grid. Whole Home Wi-Fi does
    not add to Sales Rep compensation.
  - Owner: a $45 Whole Home Wi-Fi attachment payout, in addition to the Owner
    package grid.
  - Sales Team Leader: $300 personal deal rate plus $25 per eligible team
    install.
- Owner Orders view with seller, customer, package, status, rep pay, and
  estimated AGENT order profit.
- Payout totals for every role plus Owner monthly/yearly AGENT commission
  summaries.
- Install-based individual and team leaderboards, including an AGENT-wide
  install total. Owners can rename teams and assign reps to them.
- Operations workspace with order search, status workflow, lead-assignment
  history, notifications, and demo payroll export.

## Current demo limitations

All information resets on browser refresh. The current app is intentionally
front-end/demo only. Production integration would need persistent data,
authenticated accounts, permission enforcement on the server, audit history,
and CRM/telephony/calendar connections.

## Project structure

- `app/page.tsx` — portal UI, demo state, role handling, and workflows.
- `app/*.css` — visual styling for each functional area.
- `db/` — starter database schema surface for future persistence.
- `worker/` — runtime worker entry point.
