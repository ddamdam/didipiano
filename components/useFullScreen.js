"use client";
import { useEffect, useRef, useState } from "react";

export function useFullScreen() {
  const [full, setFull] = useState(false);
  const trigger = useRef(null);
  const exitButton = useRef(null);
  const native = useRef(false);
  const restore = useRef(0);
  function close() {
    setFull(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    requestAnimationFrame(() => { trigger.current?.focus({preventScroll:true}); window.scrollTo(0,restore.current); });
  }
  async function open() {
    restore.current = window.scrollY;
    setFull(true);
    try { await document.documentElement.requestFullscreen?.(); } catch { /* The viewport layout also works without native fullscreen. */ }
  }
  useEffect(() => {
    if (!full) return;
    document.documentElement.classList.add("practice-full");
    exitButton.current?.focus({preventScroll:true});
    const change = () => {
      if (document.fullscreenElement) native.current = true;
      else if (native.current) close();
    };
    const key = e => { if (e.key === "Escape") close(); };
    change();
    document.addEventListener("fullscreenchange",change);
    document.addEventListener("keydown",key);
    return () => {
      document.documentElement.classList.remove("practice-full");
      native.current = false;
      document.removeEventListener("fullscreenchange",change);
      document.removeEventListener("keydown",key);
    };
  }, [full]);
  return { full, open, close, trigger, exitButton };
}
