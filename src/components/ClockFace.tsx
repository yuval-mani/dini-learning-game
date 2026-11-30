import { handAngles } from '../engine/clock.ts';

/**
 * A large, plain analog clock: every number written, minute ticks, a short thick hour
 * hand and a long thin minute hand in different colors. Always drawn left to right.
 */
export function ClockFace({ hour, minute, size = 300 }: { hour: number; minute: number; size?: number }) {
  const angles = handAngles(hour, minute);
  const point = (angle: number, radius: number) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return { x: 100 + radius * Math.cos(rad), y: 100 + radius * Math.sin(rad) };
  };
  // The hour hand stops well inside the numbers; the minute hand reaches past them to the minute
  // ticks. Each ends in an arrow tip, so the two lengths are easy to tell apart at a glance.
  const hourEnd = point(angles.hour, 30);
  const minuteEnd = point(angles.minute, 76);
  const tip = (angle: number, base: number, length: number, half: number) => {
    const end = point(angle, base + length);
    const left = point(angle - (half * 180) / (Math.PI * base), base);
    const right = point(angle + (half * 180) / (Math.PI * base), base);
    return `${end.x},${end.y} ${left.x},${left.y} ${right.x},${right.y}`;
  };
  return (
    <svg className="clock-face" viewBox="0 0 200 200" width={size} height={size} role="img" aria-label="שָׁעוֹן" data-testid="clock">
      <circle cx="100" cy="100" r="95" fill="#fffdf8" stroke="#3f6f68" strokeWidth="5" />
      {Array.from({ length: 60 }, (_, index) => {
        const major = index % 5 === 0;
        const from = point(index * 6, major ? 80 : 85);
        const to = point(index * 6, 89);
        return <line key={index} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#8a9a96" strokeWidth={major ? 2.6 : 1} strokeLinecap="round" />;
      })}
      <line x1="100" y1="100" x2={minuteEnd.x} y2={minuteEnd.y} stroke="#2a9d8f" strokeWidth="4" strokeLinecap="round" data-hand="minute" />
      <polygon points={tip(angles.minute, 74, 14, 6)} fill="#2a9d8f" />
      <line x1="100" y1="100" x2={hourEnd.x} y2={hourEnd.y} stroke="#2f3b39" strokeWidth="10" strokeLinecap="round" data-hand="hour" />
      <polygon points={tip(angles.hour, 28, 13, 10)} fill="#2f3b39" />
      <circle cx="100" cy="100" r="7" fill="#2f3b39" />
      {/* Numbers on top of the hands, with a light halo, so a hand never hides one. */}
      {Array.from({ length: 12 }, (_, index) => {
        const value = index + 1;
        const at = point(value * 30, 66);
        return (
          <text key={value} x={at.x} y={at.y} textAnchor="middle" dominantBaseline="central" fontSize="17" fontWeight="700" fill="#2f3b39" fontFamily="Rubik, Heebo, sans-serif" stroke="#fffdf8" strokeWidth="4" paintOrder="stroke">
            {value}
          </text>
        );
      })}

    </svg>
  );
}
