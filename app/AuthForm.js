"use client";

import { useState } from "react";

// One form for both screens. mode is "login" or "register".
export default function AuthForm({ mode }) {
  const register = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (register && password.length < 8) { setError("Use at least 8 characters for your password."); return; }
    setBusy(true);
    setError("");
    try {
      const res = await fetch(register ? "/api/register" : "/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(register ? { name, email, password } : { email, password }),
      });
      if (res.ok) { window.location.href = "/"; return; }
      const j = await res.json().catch(() => ({}));
      setError(j.error || (register ? "Could not create the account." : "Could not log in."));
    } catch {
      setError("No connection. Check your internet and try again.");
    }
    setBusy(false);
  }

  const ready = email && password && (!register || name);

  return (
    <main className="login">
      <form className="card auth" onSubmit={submit} noValidate>
        <div className="auth-head">
          <div className="brand">
            <img src="/logo.svg" alt="" width="48" height="48" />
            <div><b className="brand-name">Paisa</b><span className="tagline">Every rupee, planned.</span></div>
          </div>
          <h1>{register ? "Create your account" : "Welcome back"}</h1>
          <div className="muted">
            {register ? "Your budget stays private to you." : "Log in to open your budget planner."}
          </div>
        </div>

        {register ? (
          <label className="field" htmlFor="name">Your name
            <input id="name" autoComplete="name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoFocus />
          </label>
        ) : null}

        <label className="field" htmlFor="email">Email
          <input id="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
            value={email} onChange={(e) => setEmail(e.target.value)} autoFocus={!register} />
        </label>

        <label className="field" htmlFor="password">Password
          <span className="pw">
            <input id="password" type={show ? "text" : "password"} autoComplete={register ? "new-password" : "current-password"}
              value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className="pw-toggle" onClick={() => setShow(!show)} aria-pressed={show}>
              {show ? "Hide" : "Show"}
            </button>
          </span>
          {register ? <span className="hint">At least 8 characters.</span> : null}
        </label>

        {error ? <div className="alert on" role="alert">{error}</div> : null}

        <button className="primary" type="submit" disabled={busy || !ready}>
          {busy ? (register ? "Creating account…" : "Logging in…") : (register ? "Create account" : "Log in")}
        </button>

        <div className="auth-switch">
          {register ? "Already have an account? " : "New here? "}
          <a href={register ? "/login" : "/register"}>{register ? "Log in" : "Create an account"}</a>
        </div>
      </form>
    </main>
  );
}
