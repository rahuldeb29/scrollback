"use client";
/**
 * Original sound design, synthesised live with the Web Audio API (no audio
 * files, nothing licensed). Off by default; never plays before the user turns
 * it on, which is itself a user gesture.
 */
import { useSyncExternalStore } from "react";

const KEY = "scrollback:sound";
let enabled = false;
let loaded = false;
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    enabled = localStorage.getItem(KEY) === "1";
  } catch {}
}

export function useSoundEnabled() {
  load();
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => enabled,
    () => false,
  );
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  try {
    if (on) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {}
  if (on) {
    audio();
    void ctx?.resume();
    play("pop");
  }
  listeners.forEach((l) => l());
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
  }
  return ctx;
}

function tone(freq: number, at: number, dur: number, type: OscillatorType = "sine", gain = 0.6, slideTo?: number) {
  const c = ctx!;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(master!);
  o.start(at);
  o.stop(at + dur + 0.02);
}

function noise(at: number, dur: number, from: number, to: number, gain = 0.5) {
  const c = ctx!;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 1.4;
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(master!);
  src.start(at);
}

export type Sfx = "tap" | "whoosh" | "pop" | "reveal" | "tick" | "confetti" | "intro";

let lastTick = 0;
export function play(name: Sfx) {
  load();
  if (!enabled) return;
  const c = audio();
  if (!c || c.state === "closed") return;
  if (c.state === "suspended") void c.resume();
  const t = c.currentTime + 0.01;
  switch (name) {
    case "tap":
      tone(1400, t, 0.05, "triangle", 0.25);
      break;
    case "whoosh":
      noise(t, 0.42, 300, 2600, 0.55);
      break;
    case "pop":
      tone(520, t, 0.12, "sine", 0.5, 900);
      break;
    case "tick": {
      if (performance.now() - lastTick < 45) return;
      lastTick = performance.now();
      tone(2200, t, 0.025, "square", 0.08);
      break;
    }
    case "reveal":
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.06, 0.5, "triangle", 0.28));
      break;
    case "confetti":
      for (let i = 0; i < 8; i++) tone(1800 + Math.random() * 1600, t + i * 0.035, 0.08, "sine", 0.12);
      break;
    case "intro":
      noise(t, 1.1, 120, 4000, 0.35);
      [261.63, 329.63, 392, 523.25].forEach((f, i) => tone(f, t + 0.35 + i * 0.09, 1.2, "sawtooth", 0.07));
      tone(130.81, t + 0.35, 1.4, "sine", 0.5);
      break;
  }
}
