"use client";
import { useEffect, useState } from "react";

export function useFullScreen() {
  const [full,setFull] = useState(false);
  useEffect(() => {
    const changed = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange",changed);
    return () => document.removeEventListener("fullscreenchange",changed);
  }, []);
  async function toggle() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen();
        await screen.orientation?.lock?.("landscape");
      }
    } catch { /* The stage also fills the viewport when orientation lock is unavailable. */ }
  }
  return { full,toggle };
}
