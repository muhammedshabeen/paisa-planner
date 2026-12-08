// Money with people: what you gave to or got from someone, kept in its own tables on the server
// (contacts + money_moves), separate from the monthly budget.
// Balance per person = gave - got. Above zero: they owe you. Below zero: you owe them.
export function initPeople(h) {
  const { $, ask, leave, dayLabel, today, dkey } = h;
  const inr = (n) => {
    const v = Math.round(n * 100) / 100;
    return (v < 0 ? "-" : "") + "₹" + Math.abs(v).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  };
  let people = [];
  let dir = "gave";
  let fresh = null;
  let openId = null;

  const HINT = {
    gave: "Money went out: you lent it or paid for them. They owe you.",
    got: "Money came in: they paid you back or lent you money.",
  };

  async function api(url, opts) {
    const res = await fetch(url, Object.assign({ cache: "no-store" }, opts));
    if (res.status === 401) { location.href = "/login"; throw new Error("logged out"); }
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || "Something went wrong. Try again.");
    return j;
  }

  // "list": people + Add button. "add": the entry form. With nobody saved yet, the form is all there is.
  function setMode(m) {
    const card = $("peopleCard");
    card.dataset.mode = m;
    $("pHead").textContent = m === "add" ? "Add entry" : "Money with people";
    if (m === "list") showErr("");
  }

  async function load() {
    try {
      const j = await api("/api/people");
      people = j.people || [];
      render();
    } catch (e) {
      if (e.message !== "logged out") {
        const l = $("peopleList");
        l.textContent = "";
        const d = document.createElement("div");
        d.className = "muted";
        d.textContent = "Could not load your list. Check your connection, then reopen this tab.";
        l.appendChild(d);
      }
    }
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function render() {
    let get = 0, owe = 0;
    people.forEach((p) => { const b = p.gave - p.got; if (b > 0) get += b; else owe -= b; });
    $("pGet").textContent = inr(get);
    $("pOwe").textContent = inr(owe);
    $("peopleCard").dataset.empty = people.length ? "0" : "1";
    $("pCount").textContent = people.length ? people.length + (people.length === 1 ? " person" : " people") : "";

    const dl = $("pNames");
    dl.textContent = "";
    people.forEach((p) => { const o = document.createElement("option"); o.value = p.name; dl.appendChild(o); });

    const list = $("peopleList");
    list.textContent = "";
    if (!people.length) {
      const e = el("div", "p-none");
      e.appendChild(el("span", "p-none-ic", "\u20b9"));
      e.appendChild(el("b", null, "No one yet"));
      e.appendChild(el("p", "muted", "Track money you lend to or borrow from friends and family. Add your first entry to start."));
      list.appendChild(e);
      return;
    }
    people.forEach((p) => {
      const bal = p.gave - p.got;
      const d = el("details", "person");
      if (openId === p.id) d.open = true;
      d.addEventListener("toggle", () => { if (d.open) openId = p.id; else if (openId === p.id) openId = null; });

      const s = el("summary");
      s.appendChild(el("span", "p-av", (p.name.trim()[0] || "?").toUpperCase()));
      const nm = el("span", "p-name");
      nm.appendChild(el("b", null, p.name));
      nm.appendChild(el("small", null, p.moves.length + (p.moves.length === 1 ? " entry" : " entries") + (p.last ? " · " + dayLabel(p.last) : "")));
      s.appendChild(nm);
      const b = el("span", "p-bal " + (bal > 0 ? "get" : bal < 0 ? "owe" : "even"));
      if (bal === 0) b.appendChild(el("small", null, "Settled"));
      else {
        b.appendChild(document.createTextNode(inr(Math.abs(bal))));
        b.appendChild(el("small", null, bal > 0 ? "Owes you" : "You owe"));
      }
      s.appendChild(b);
      d.appendChild(s);

      const body = el("div", "p-body");
      p.moves.forEach((m) => {
        const row = el("div", "mv" + (fresh === m.id ? " fresh" : ""));
        row.appendChild(el("span", "mv-dir " + m.direction, m.direction === "gave" ? "↑" : "↓"));
        const t = el("div");
        t.appendChild(el("b", null, m.title));
        t.appendChild(el("small", null, (m.direction === "gave" ? "You gave" : "You got") + " · " + dayLabel(m.date)));
        row.appendChild(t);
        row.appendChild(el("b", "mv-amt " + m.direction, (m.direction === "gave" ? "+" : "−") + inr(m.amount)));
        const del = el("button", "del", "×");
        del.type = "button";
        del.setAttribute("aria-label", "Remove " + m.title);
        del.addEventListener("click", () => {
          leave(row, async () => {
            try { await api("/api/people/moves?id=" + m.id, { method: "DELETE" }); } catch (e) { showErr(e.message); }
            load();
          });
        });
        row.appendChild(del);
        body.appendChild(row);
      });

      const acts = el("div", "p-acts");
      const add = el("button", null, "Add entry for " + p.name);
      add.type = "button";
      add.addEventListener("click", () => {
        openForm(p.name, bal > 0 ? "got" : "gave"); // suggest the direction that settles the balance
      });
      const rm = el("button", "p-del", "Delete person");
      rm.type = "button";
      rm.addEventListener("click", async () => {
        const yes = await ask("Delete " + p.name + "?", "All " + p.moves.length + " of their entries will be deleted too. This cannot be undone.", "Delete");
        if (!yes) return;
        leave(d, async () => {
          try { await api("/api/people?id=" + p.id, { method: "DELETE" }); } catch (e) { showErr(e.message); }
          if (openId === p.id) openId = null;
          load();
        });
      });
      acts.appendChild(add);
      acts.appendChild(rm);
      body.appendChild(acts);
      d.appendChild(body);
      list.appendChild(d);
    });
    fresh = null;
  }

  function setDir(v) {
    dir = v;
    document.querySelectorAll("#moveForm [data-dir]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.dir === v)));
    $("pHint").textContent = HINT[v];
  }
  function showErr(msg) {
    const e = $("pErr");
    e.textContent = msg || "";
    e.className = "alert" + (msg ? " on" : "");
  }
  function resetDate() {
    const d = $("pDate");
    d.max = dkey(today);
    d.value = dkey(today);
  }

  function openForm(name, d) {
    $("pName").value = name || "";
    $("pTitle").value = "";
    $("pAmt").value = "";
    resetDate();
    setDir(d || "gave");
    setMode("add");
    render();
    $("peopleCard").scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => $(name ? "pTitle" : "pName").focus({ preventScroll: true }), 250);
  }

  $("pAddBtn").addEventListener("click", () => openForm("", "gave"));
  $("pCancel").addEventListener("click", () => { setMode("list"); render(); });

  document.querySelectorAll("#moveForm [data-dir]").forEach((b) => b.addEventListener("click", () => setDir(b.dataset.dir)));
  $("moveForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("pName").value.trim(), title = $("pTitle").value.trim(), amount = parseFloat($("pAmt").value);
    if (!name) { $("pName").focus(); return; }
    if (!title) { $("pTitle").focus(); return; }
    if (!(amount > 0)) { $("pAmt").focus(); return; }
    const btn = $("pSave");
    btn.disabled = true;
    btn.textContent = "Saving…";
    showErr("");
    try {
      const j = await api("/api/people/moves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, title, amount, direction: dir, date: $("pDate").value || dkey(today) }),
      });
      fresh = j.id;
      openId = j.contactId;
      $("pTitle").value = "";
      $("pAmt").value = "";
      resetDate();
      $("pName").value = "";
      await load();
      setMode("list");
      btn.textContent = "Save";
    } catch (err) {
      showErr(err.message);
      btn.textContent = "Save";
    }
    btn.disabled = false;
  });

  setDir("gave");
  resetDate();
  load();
}
