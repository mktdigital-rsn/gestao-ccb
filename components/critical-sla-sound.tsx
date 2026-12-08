"use client";

import { useEffect } from "react";

type AudioWindow = Window & typeof globalThis & {
  webkitAudioContext?: typeof AudioContext;
};

export function CriticalSlaSound({ active }: { active: boolean }) {
  useEffect(() => {
    if (!active || typeof window === "undefined") return;

    const audioWindow = window as AudioWindow;
    const AudioContextCtor = audioWindow.AudioContext || audioWindow.webkitAudioContext;
    if (!AudioContextCtor) return;

    const context = new AudioContextCtor();
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.32);
    gain.connect(context.destination);

    const first = context.createOscillator();
    first.type = "sine";
    first.frequency.setValueAtTime(880, context.currentTime);
    first.connect(gain);

    const second = context.createOscillator();
    second.type = "sine";
    second.frequency.setValueAtTime(1175, context.currentTime + 0.13);
    second.connect(gain);

    const start = async () => {
      try {
        if (context.state === "suspended") await context.resume();
        first.start(context.currentTime);
        first.stop(context.currentTime + 0.14);
        second.start(context.currentTime + 0.16);
        second.stop(context.currentTime + 0.32);
      } catch {
        await context.close().catch(() => undefined);
      }
    };

    void start();

    return () => {
      first.disconnect();
      second.disconnect();
      gain.disconnect();
      void context.close().catch(() => undefined);
    };
  }, [active]);

  return null;
}
