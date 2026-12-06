import type { ImgHTMLAttributes } from "react";
import mascot from "@/assets/kaliza-mascot.png.asset.json";

type KalizaRobotProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt"> & {
  compact?: boolean;
};

/** Reference-matched mascot shared by the three growth-workspace screens. */
export function KalizaRobot({ compact = false, className = "", ...props }: KalizaRobotProps) {
  return (
    <img
      src={mascot.url}
      alt="Kaliza growth manager"
      className={`kaliza-mascot ${compact ? "kaliza-mascot-compact" : ""} ${className}`}
      loading="lazy"
      decoding="async"
      draggable={false}
      {...props}
    />
  );
}
