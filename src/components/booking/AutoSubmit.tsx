"use client";
import { useEffect, useRef } from "react";

/** Soumet le formulaire parent dès qu'un filtre change (le bouton reste disponible sans JS). */
export function AutoSubmit() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const onChange = () => form.requestSubmit();
    form.addEventListener("change", onChange);
    form.dataset.autosubmit = "true";
    return () => form.removeEventListener("change", onChange);
  }, []);
  return <span ref={ref} hidden />;
}
