// Money with people: what you gave to or got from someone, kept in its own tables on the server
// (contacts + money_moves), separate from the monthly budget.
// Balance per person = gave - got. Above zero: they owe you. Below zero: you owe them.
export function initPeople(h) {
  const { $, ask, leave, toast, dayLabel, today, dkey } = h;
  const inr = (n) => {
    const v = Math.round(n * 100) / 100;
    return (v < 0 ? "-" : "") + "₹" + Math.abs(v).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  };
  let people = [];
  let dir = "gave";
  let fresh = null;
  let editId = null; // set while the pop-up edits an existing entry
  const hm = /^#people\/(\d+)$/.exec(location.hash);
  let openId = hm ? Number(hm[1]) : null;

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

  // The entry form lives in a pop-up (#pModal), opened from the Add button.
  let back = null;
  function openModal() {
    const m = $("pModal");
    back = document.activeElement;
    m.hidden = false;
    requestAnimationFrame(() => m.classList.add("open"));
    document.addEventListener("keydown", onKey);
  }
  function closeModal() {
    const m = $("pModal");
    m.classList.remove("open");
    setTimeout(() => { m.hidden = true; }, 200);
    document.removeEventListener("keydown", onKey);
    showErr("");
    if (back && back.focus) back.focus({ preventScroll: true });
  }
  function onKey(e) { if (e.key === "Escape") closeModal(); }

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
      e.appendChild(el("p", "muted", "Track money you lend to or borrow from friends and family. Tap Add to save your first entry."));
      list.appendChild(e);
      renderDetail();
      return;
    }
    people.forEach((p) => {
      const bal = p.gave - p.got;
      const row = el("button", "person");
      row.type = "button";
      row.appendChild(el("span", "p-av", (p.name.trim()[0] || "?").toUpperCase()));
      const nm = el("span", "p-name");
      nm.appendChild(el("b", null, p.name));
      nm.appendChild(el("small", null, p.moves.length + (p.moves.length === 1 ? " entry" : " entries") + (p.last ? " · " + dayLabel(p.last) : "")));
      row.appendChild(nm);
      row.appendChild(balTag(bal));
      row.appendChild(el("span", "p-go"));
      row.addEventListener("click", () => showPerson(p.id));
      list.appendChild(row);
    });
    renderDetail();
  }

  function balTag(bal) {
    const b = el("span", "p-bal " + (bal > 0 ? "get" : bal < 0 ? "owe" : "even"));
    if (bal === 0) b.appendChild(el("small", null, "Settled"));
    else {
      b.appendChild(document.createTextNode(inr(Math.abs(bal))));
      b.appendChild(el("small", null, bal > 0 ? "Owes you" : "You owe"));
    }
    return b;
  }

  // One person's page: their balance, every entry, and the actions.
  // The person's page is kept in the address as #people/<id>, so a refresh reopens it.
  function setHash(id) {
    history.replaceState(null, "", "#people" + (id ? "/" + id : ""));
  }
  function showPerson(id) {
    openId = id;
    setHash(id);
    renderDetail();
    $("peopleCard").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function renderDetail() {
    const card = $("peopleCard"), box = $("pDetail");
    const p = people.find((x) => x.id === openId);
    if (!p) {
      if (openId !== null && location.hash.startsWith("#people/")) setHash(null);
      openId = null; card.dataset.view = "list"; box.textContent = ""; return;
    }
    card.dataset.view = "detail";
    box.textContent = "";
    const bal = p.gave - p.got;

    const back = el("button", "p-back", "People");
    back.type = "button";
    back.addEventListener("click", () => { openId = null; setHash(null); renderDetail(); });
    // top bar: back on the left, delete (bin icon) on the right
    const top = el("div", "p-dtop");
    top.appendChild(back);
    const rm = el("button", "p-trash");
    rm.type = "button";
    rm.title = "Delete " + p.name;
    rm.setAttribute("aria-label", "Delete " + p.name);
    rm.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/></svg>';
    top.appendChild(rm);
    box.appendChild(top);

    const head = el("div", "p-dhead");
    head.appendChild(el("span", "p-av big", (p.name.trim()[0] || "?").toUpperCase()));
    const nm = el("div", "p-name");
    nm.appendChild(el("h2", null, p.name));
    nm.appendChild(el("small", null, p.moves.length + (p.moves.length === 1 ? " entry" : " entries")));
    head.appendChild(nm);
    head.appendChild(balTag(bal));
    box.appendChild(head);

    const sums = el("div", "today owe");
    const g = el("div", "get"); g.appendChild(el("span", null, "You gave")); g.appendChild(el("b", null, inr(p.gave)));
    const r = el("div", "give"); r.appendChild(el("span", null, "You got")); r.appendChild(el("b", null, inr(p.got)));
    sums.appendChild(g); sums.appendChild(r);
    box.appendChild(sums);

    const rh = el("div", "rowhead p-entries-h");
    rh.appendChild(el("h3", null, "Entries"));
    const add = el("button", "primary p-add", "+ Add entry");
    add.type = "button";
    add.addEventListener("click", () => openForm(p.name, bal > 0 ? "got" : "gave")); // suggest the direction that settles the balance
    rh.appendChild(add);
    box.appendChild(rh);

    const moves = el("div", "p-moves");
    if (!p.moves.length) moves.appendChild(el("div", "muted", "No entries left."));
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
      del.addEventListener("click", async () => {
        const yes = await ask("Delete this entry?", "\u201c" + m.title + "\u201d (" + inr(m.amount) + ", " + (m.direction === "gave" ? "you gave" : "you got") + ", " + dayLabel(m.date) + ") will be removed from " + p.name + "\u2019s entries. This cannot be undone.", "Delete");
        if (!yes) return;
        leave(row, async () => {
          try { await api("/api/people/moves?id=" + m.id, { method: "DELETE" }); toast("Entry deleted"); } catch (e) { toast(e.message, true); }
          load();
        });
      });
      const ed = el("button", "del mv-edit");
      ed.type = "button";
      ed.setAttribute("aria-label", "Edit " + m.title);
      ed.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>';
      ed.addEventListener("click", () => openEdit(p, m));
      row.appendChild(ed);
      row.appendChild(del);
      moves.appendChild(row);
    });
    box.appendChild(moves);

    rm.addEventListener("click", async () => {
      const yes = await ask("Delete " + p.name + "?", "All " + p.moves.length + " of their entries will be deleted too. This cannot be undone.", "Delete");
      if (!yes) return;
      leave(box, async () => {
        try { await api("/api/people?id=" + p.id, { method: "DELETE" }); toast(p.name + " deleted"); } catch (e) { toast(e.message, true); }
        openId = null;
        setHash(null);
        await load();
        box.classList.remove("leaving");
      });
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

  // Edit: the same pop-up, filled in with the entry. The person stays the same.
  function openEdit(p, m) {
    editId = m.id;
    $("pName").value = p.name;
    $("pTitle").value = m.title;
    $("pAmt").value = String(m.amount);
    resetDate();
    $("pDate").value = m.date;
    setDir(m.direction);
    showErr("");
    $("pModal").classList.add("for-person");
    $("pModalTitle").textContent = "Edit entry for " + p.name;
    $("pSave").textContent = "Save changes";
    openModal();
    setTimeout(() => $("pTitle").focus({ preventScroll: true }), 220);
  }

  function openForm(name, d) {
    editId = null;
    $("pSave").textContent = "Save";
    $("pName").value = name || "";
    $("pTitle").value = "";
    $("pAmt").value = "";
    resetDate();
    setDir(d || "gave");
    showErr("");
    // From a person's page the person is already known: hide the Person field and name them in the title.
    $("pModal").classList.toggle("for-person", !!name);
    $("pModalTitle").textContent = name ? "Add entry for " + name : "Add entry";
    openModal();
    setTimeout(() => $(name ? "pTitle" : "pName").focus({ preventScroll: true }), 220);
  }

  $("pAddBtn").addEventListener("click", () => openForm("", "gave"));
  $("pCancel").addEventListener("click", closeModal);
  $("pModal").addEventListener("click", (e) => { if (e.target === $("pModal")) closeModal(); });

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
      const date = $("pDate").value || dkey(today);
      const j = editId
        ? await api("/api/people/moves?id=" + editId, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title, amount, direction: dir, date }),
          })
        : await api("/api/people/moves", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, title, amount, direction: dir, date }),
          });
      fresh = j.id;
      if (openId !== null) openId = j.contactId;
      $("pTitle").value = "";
      $("pAmt").value = "";
      resetDate();
      $("pName").value = "";
      const label = editId ? "Save changes" : "Save";
      toast(editId ? "Entry updated" : inr(amount) + (dir === "gave" ? " given to " : " got from ") + name + " saved");
      editId = null;
      closeModal();
      await load();
      btn.textContent = label;
    } catch (err) {
      showErr(err.message);
      btn.textContent = editId ? "Save changes" : "Save";
    }
    btn.disabled = false;
  });

  setDir("gave");
  resetDate();
  load();
}
