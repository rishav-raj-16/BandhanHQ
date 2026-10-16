import type { CSSProperties } from "react";

/** Seeded variation keeps hydration stable and gives each replay a different shower. */
function particles(seed: number) {
  let state = (seed ^ 0x51f15e) >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: 168 }, () => {
    const drift = (random() - .5) * 300;
    return {
      left: random() * 100, width: 6 + random() * 10, height: 9 + random() * 14,
      shape: Math.floor(random() * 4), color: random() > .5 ? "#c8a363" : "#79335f",
      delay: 2.75 + random() * 4.8, duration: 4.6 + random() * 1.6,
      drift, driftA: drift * .25 + (random() - .5) * 65, driftB: drift * .65 + (random() - .5) * 65,
      start: (random() - .5) * 360, turn: (random() > .5 ? 1 : -1) * (220 + random() * 550),
      flutter: 1.3 + random() * 1.7, flutterDelay: -random() * 3, opacity: .65 + random() * .3,
    };
  });
}

export function CelebrationConfetti({ seed = 1 }: { seed?: number }) {
  return <div className="celebration-viewport-confetti" aria-hidden="true">
    {particles(seed).map((piece, index) => <span key={index} className="celebration-confetti-piece"
      style={{ left: `${piece.left}%`, width: `${piece.width}px`, height: `${piece.height}px`, animationDelay: `${piece.delay}s`, animationDuration: `${piece.duration}s`, "--shower-drift": `${piece.drift}px`, "--shower-drift-a": `${piece.driftA}px`, "--shower-drift-b": `${piece.driftB}px`, "--shower-start": `${piece.start}deg`, "--shower-turn": `${piece.turn}deg`, "--piece-opacity": piece.opacity } as CSSProperties}>
      <span className={`confetti-flutter confetti-shape-${piece.shape}`} style={{ backgroundColor: piece.color, animationDuration: `${piece.flutter}s`, animationDelay: `${piece.flutterDelay}s` }}/>
    </span>)}
  </div>;
}
