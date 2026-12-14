"use client";

import { useRef } from "react";

export function RecenterButton({
  onFit,
  onLocate,
}: {
  onFit: () => void;
  onLocate: (point: { lat: number; lng: number }) => void;
}) {
  const timer = useRef<number | null>(null);
  const held = useRef(false);

  function clearTimer() {
    if (timer.current == null) return;
    window.clearTimeout(timer.current);
    timer.current = null;
  }

  function locate() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (position) => onLocate({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 8000 },
    );
  }

  return (
    <button
      type="button"
      className="map-float h-11 w-11 rounded-full p-0"
      aria-label="Fit to pins"
      title="Fit to pins. Hold for my location."
      data-recenter
      onPointerDown={(event) => {
        event.stopPropagation();
        held.current = false;
        clearTimer();
        timer.current = window.setTimeout(() => {
          held.current = true;
          timer.current = null;
          locate();
        }, 500);
      }}
      onPointerUp={clearTimer}
      onPointerCancel={clearTimer}
      onContextMenu={(event) => {
        event.preventDefault();
        locate();
      }}
      onClick={() => {
        if (held.current) {
          held.current = false;
          return;
        }
        onFit();
      }}
    >
      <CrosshairIcon />
    </button>
  );
}

function CrosshairIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="3.25" stroke="currentColor" strokeWidth="1.6" />
      <path d="M10 1.5v3.25M10 15.25V18.5M1.5 10h3.25M15.25 10H18.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
