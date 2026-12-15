"use client";

import { useState } from "react";
import { addAccount, removeAccount, resetPassword, type Account } from "./live-api";

const roles = ["Sales Rep", "Sales Team Leader", "Owner"];

/** Owner panel for creating logins, resetting passwords and removing people. */
export function AccountsPanel({ accounts, me, reload, show }: { accounts: Account[]; me: string; reload: () => Promise<void>; show: (message: string) => void }) {
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("Sales Rep");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError("");
    try {
      await work();
      await reload();
      show(done);
      return true;
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const add = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (await run(() => addAccount({ displayName, username, role, password }), `Login created for ${displayName}`)) {
      setDisplayName(""); setUsername(""); setPassword(""); setRole("Sales Rep");
    }
  };
  const reset = (account: Account) => {
    const next = window.prompt(`New password for ${account.displayName} (at least 8 characters)`);
    if (next) void run(() => resetPassword(account.id, next), `Password reset for ${account.displayName}`);
  };
  const remove = (account: Account) => {
    if (window.confirm(`Remove ${account.displayName}'s login? Their leads go back to unassigned.`)) void run(() => removeAccount(account.id), `${account.displayName} removed`);
  };

  return <section className="panel accounts-panel">
    <div><p className="eyebrow">TEAM LOGINS</p><h2>Who can sign in.</h2><p>Each person gets their own username and password. Reps only ever see the leads you assign them.</p></div>
    <form className="account-form" onSubmit={add}>
      <label>Name<input value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Roniel Diaz" required /></label>
      <label>Username<input value={username} onChange={(event) => setUsername(event.target.value)} placeholder="roniel" autoComplete="off" required /></label>
      <label>Role<select value={role} onChange={(event) => setRole(event.target.value)}>{roles.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Temporary password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={8} required /></label>
      <button className="new-lead" disabled={busy}>Create login</button>
    </form>
    {error && <p className="login-error">{error}</p>}
    <div className="account-list">{accounts.map((account) => <div key={account.id}>
      <span><b>{account.displayName}</b><small>{account.username} · {account.role}</small></span>
      <button className="plain-button" disabled={busy} onClick={() => reset(account)}>Reset password</button>
      {account.username !== me && <button className="plain-button danger" disabled={busy} onClick={() => remove(account)}>Remove</button>}
    </div>)}</div>
  </section>;
}
