import type { ImgHTMLAttributes } from "react";

type KalizaRobotProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt"> & {
  compact?: boolean;
};

/** Reference-matched mascot shared by the three growth-workspace screens. */
export function KalizaRobot({ compact = false, className = "", ...props }: KalizaRobotProps) {
  return (
    <img
      src="/mascots/kaliza-mascot.png"
      alt="Kaliza growth manager"
      className={`kaliza-mascot ${compact ? "kaliza-mascot-compact" : ""} ${className}`}
      loading="eager"
      decoding="async"
      draggable={false}
      {...props}
    />
  );
}
