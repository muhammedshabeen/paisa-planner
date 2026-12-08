"use client";

import { useEffect, useRef } from "react";
import { MARKUP } from "../lib/plannerMarkup";
import { initPlanner } from "../lib/plannerLogic";

export default function Planner({ uid, name }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || el.dataset.ready) return;
    el.dataset.ready = "1";
    initPlanner({ uid });
    // Account menu behind the avatar: name, light/dark, log out.
    const who = el.querySelector("#who");
    const menu = el.querySelector("#acctMenu");
    who.textContent = (name || "?").trim().charAt(0).toUpperCase();
    who.setAttribute("aria-label", "Account menu for " + name);
    el.querySelector("#whoName").textContent = name;
    const setOpen = (open) => { menu.classList.toggle("open", open); who.setAttribute("aria-expanded", String(open)); };
    who.addEventListener("click", (e) => { e.stopPropagation(); setOpen(!menu.classList.contains("open")); });
    document.addEventListener("click", (e) => { if (!menu.contains(e.target)) setOpen(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });

    // Phone tab bar: shows one group of sections at a time (CSS ignores it on wide screens).
    // The open tab is kept in the address (#people, #spend...) and on the device, so a refresh stays on it.
    const tabs = ["home", "spend", "plan", "people", "chart"];
    const show = (view) => {
      el.dataset.view = view;
      try { localStorage.setItem("paisa-tab", view); } catch {}
      el.style.setProperty("--tab", tabs.indexOf(view));
      el.querySelectorAll(".tabbar [data-go]").forEach((b) =>
        b.dataset.go === view ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")
      );
    };
    // The address wins; if it has no tab (e.g. opened from a home-screen icon), reopen the last tab used.
    let start = location.hash.slice(1).split("/")[0];
    if (!tabs.includes(start)) { try { start = localStorage.getItem("paisa-tab"); } catch {} }
    if (!tabs.includes(start)) start = "home";
    show(start);
    if (start !== "home" && !location.hash) history.replaceState(null, "", "#" + start);
    el.querySelectorAll(".tabbar [data-go]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const view = btn.dataset.go;
        if (el.dataset.view === view) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
        show(view);
        history.replaceState(null, "", view === "home" ? location.pathname : "#" + view);
        window.scrollTo({ top: 0 });
      });
    });
  }, [uid, name]);
  return <main ref={ref} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: MARKUP }} />;
}
