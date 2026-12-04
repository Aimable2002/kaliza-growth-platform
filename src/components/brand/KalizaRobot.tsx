import { useId, type SVGProps } from "react";

type KalizaRobotProps = SVGProps<SVGSVGElement> & {
  compact?: boolean;
};

/** Reusable Kaliza mascot artwork used across the Home, Agent and Campaigns pages. */
export function KalizaRobot({ compact = false, className, ...props }: KalizaRobotProps) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 240 250"
      role="img"
      aria-label="Kaliza friendly growth assistant robot"
      className={className}
      {...props}
    >
      <defs>
        <linearGradient id={`kaliza-robot-shell-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".55" stopColor="#e9e7ff" />
          <stop offset="1" stopColor="#aaa3ef" />
        </linearGradient>
        <linearGradient id={`kaliza-robot-purple-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9b72ff" />
          <stop offset=".55" stopColor="#6933df" />
          <stop offset="1" stopColor="#3d1ca7" />
        </linearGradient>
        <linearGradient id={`kaliza-robot-screen-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#10113f" />
          <stop offset="1" stopColor="#080b2b" />
        </linearGradient>
        <linearGradient id={`kaliza-robot-blue-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#76f4ff" />
          <stop offset="1" stopColor="#26b9ff" />
        </linearGradient>
        <filter id={`kaliza-robot-shadow-${id}`} x="-40%" y="-40%" width="180%" height="190%">
          <feDropShadow dx="0" dy="9" stdDeviation="8" floodColor="#4b2ab0" floodOpacity=".22" />
        </filter>
      </defs>

      {!compact && <ellipse cx="125" cy="233" rx="72" ry="10" fill="#7651d7" opacity=".12" />}

      {/* Raised greeting arm and soft mitten hand */}
      <path d="M72 157 42 116 27 96" fill="none" stroke="#b8b4ed" strokeWidth="23" strokeLinecap="round" />
      <path d="M72 157 42 116 27 96" fill="none" stroke="url(`#kaliza-robot-shell-${id}`)" strokeWidth="18" strokeLinecap="round" />
      <path d="M16 91c-8-4-11-13-7-20 4-7 12-8 19-3l17 14c6 5 7 13 2 19-5 6-13 6-19 1z" fill="url(`#kaliza-robot-shell-${id}`)" stroke="#c9c4f5" strokeWidth="2" />
      <path d="m13 75 8 8m4-12 8 9m-1 10 7 7" stroke="#8c80e8" strokeWidth="3" strokeLinecap="round" />

      {/* Body */}
      <g filter="url(`#kaliza-robot-shadow-${id}`)">
        <path d="M73 151c0-22 18-39 40-39h33c25 0 45 20 45 45v48c0 16-13 29-29 29h-67c-15 0-27-12-27-27z" fill="url(`#kaliza-robot-shell-${id}`)" stroke="#c7c1f2" strokeWidth="2" />
        <path d="M87 158c0-13 11-24 24-24h42c14 0 25 11 25 25v32H87z" fill="#fff" opacity=".5" />
        <path d="M111 162c0-10 8-18 18-18s18 8 18 18v15c0 10-8 18-18 18s-18-8-18-18z" fill="url(`#kaliza-robot-purple-${id}`)" />
        <path d="m120 164 18 18m0-18-18 18" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
        <path d="M91 207h76" stroke="#c3bdf1" strokeWidth="3" strokeLinecap="round" opacity=".7" />
      </g>

      {/* Headphones */}
      <path d="M58 83c0-42 28-70 69-70s69 28 69 70" fill="none" stroke="#4b2bb7" strokeWidth="16" strokeLinecap="round" />
      <rect x="47" y="69" width="29" height="57" rx="14" fill="url(`#kaliza-robot-purple-${id}`)" stroke="#c7baff" strokeWidth="3" />
      <rect x="164" y="69" width="29" height="57" rx="14" fill="url(`#kaliza-robot-purple-${id}`)" stroke="#c7baff" strokeWidth="3" />
      <rect x="55" y="81" width="12" height="32" rx="6" fill="#c7bbff" opacity=".8" />
      <rect x="173" y="81" width="12" height="32" rx="6" fill="#c7bbff" opacity=".8" />

      {/* Head */}
      <g filter="url(`#kaliza-robot-shadow-${id}`)">
        <rect x="63" y="29" width="120" height="112" rx="43" fill="url(`#kaliza-robot-shell-${id}`)" stroke="#bcb5ef" strokeWidth="3" />
        <rect x="75" y="44" width="96" height="80" rx="31" fill="url(`#kaliza-robot-screen-${id}`)" stroke="#d4ceff" strokeWidth="3" />
        <path d="M95 77c5-9 15-9 20 0" fill="none" stroke="url(`#kaliza-robot-blue-${id}`)" strokeWidth="5" strokeLinecap="round" />
        <path d="M132 77c5-9 15-9 20 0" fill="none" stroke="url(`#kaliza-robot-blue-${id}`)" strokeWidth="5" strokeLinecap="round" />
        <path d="M104 95c10 13 27 13 38 0" fill="none" stroke="url(`#kaliza-robot-blue-${id}`)" strokeWidth="4" strokeLinecap="round" />
        <path d="M93 54c18-12 45-14 65-4" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".55" />
      </g>

      {/* Sparkles */}
      <path d="m203 40 4-13m10 25 12-7m-27 22 12 4" stroke="#8b5cf6" strokeWidth="5" strokeLinecap="round" />
      <circle cx="28" cy="143" r="4" fill="#9b72ff" />
      <path d="m205 145 3-8 3 8 8 3-8 3-3 8-3-8-8-3z" fill="#9b72ff" opacity=".85" />
    </svg>
  );
}
