"use client";
import { useEffect } from "react";

/**
 * Detects the phone's on-screen keyboard (visual viewport much shorter than the layout's full height while
 * a text field is focused) and marks <html data-kb="open">. CSS then hides the bottom nav and sticky lesson
 * buttons and pins the Run toolbar, so the keyboard never covers the editor or the Run button.
 */
export function KeyboardAware() {
  useEffect(() => {
    const vv = window.visualViewport;
    let baseline = Math.max(window.innerHeight, vv?.height ?? 0);
    let width = window.innerWidth;
    const editable = () => {
      const el = document.activeElement as HTMLElement | null;
      return !!el && (el.isContentEditable || el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !["checkbox", "radio", "range", "button", "submit"].includes((el as HTMLInputElement).type)));
    };
    const update = () => {
      if (window.innerWidth !== width) { width = window.innerWidth; baseline = 0; }
      const h = vv?.height ?? window.innerHeight;
      if (!editable()) baseline = Math.max(baseline, window.innerHeight, h);
      const open = editable() && h < baseline * 0.8;
      const root = document.documentElement;
      if (open !== (root.dataset.kb === "open")) {
        root.dataset.kb = open ? "open" : "closed";
        if (open) requestAnimationFrame(() => (document.activeElement as HTMLElement | null)?.scrollIntoView?.({ block: "nearest" }));
      }
    };
    vv?.addEventListener("resize", update);
    window.addEventListener("resize", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", () => setTimeout(update, 50));
    update();
    return () => { vv?.removeEventListener("resize", update); window.removeEventListener("resize", update); document.removeEventListener("focusin", update); };
  }, []);
  return null;
}
