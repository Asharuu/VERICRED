"use client";

import React from "react";
import { getQrMatrix } from "@/lib/vericred-data";

interface QrCodeSvgProps {
  value: string;
  size?: number;
}

export function QrCodeSvg({ value, size = 112 }: QrCodeSvgProps) {
  const matrix = React.useMemo(() => getQrMatrix(value), [value]);
  const n = matrix.length;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${n + 2} ${n + 2}`}
      role="img"
      aria-label={`QR Code untuk ${value}`}
      style={{
        background: "var(--color-paper-0)",
        borderRadius: "var(--radius-sm)",
        border: "var(--rule-soft)",
        display: "block",
        flexShrink: 0,
      }}
    >
      <rect width={n + 2} height={n + 2} fill="var(--color-paper-0)" />
      {matrix.map((row, r) =>
        row.map((cell, c) =>
          cell ? (
            <rect
              key={`${r}-${c}`}
              x={c + 1}
              y={r + 1}
              width={1}
              height={1}
              fill="var(--color-ink-0)"
            />
          ) : null
        )
      )}
    </svg>
  );
}
