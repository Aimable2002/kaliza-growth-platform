import type { ImgHTMLAttributes } from "react";

type KalizaRobotProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt"> & {
  compact?: boolean;
};

// Temporary design-preview asset from IconScout. Replace with the final owned/approved
// transparent Kaliza mascot after the layout review.
// Source: https://iconscout.com/ai-image/cute-ai-robot-wearing-headphones-waving-hand-16397501
const MASCOT_IMAGE =
  "https://cdnai.iconscout.com/ai-image/free/preview/free-ai-cute-ai-robot-wearing-headphones-waving-hand-3d-illustration-png-download-jpg-13403206.png?f=webp&h=700";

/** Shared raster mascot preview used on Home, Agent and Campaigns. */
export function KalizaRobot({ compact = false, className, style, ...props }: KalizaRobotProps) {
  return (
    <img
      src={MASCOT_IMAGE}
      alt="Friendly white AI robot wearing a headset and waving"
      className={className}
      loading="lazy"
      decoding="async"
      draggable={false}
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        objectFit: "cover",
        objectPosition: compact ? "center 12%" : "center top",
        // The IconScout preview includes a narrow creator watermark strip at the bottom.
        // Clip only that strip for this temporary layout-fit review.
        clipPath: "inset(0 0 6.5% 0)",
        ...style,
      }}
      {...props}
    />
  );
}
