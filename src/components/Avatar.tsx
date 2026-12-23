"use client";

export function Avatar({
  src,
  name,
  size = 40,
  className = "",
}: {
  src?: string | null;
  name: string;
  size?: number;
  className?: string;
}) {
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`rounded-full object-cover shrink-0 bg-[#E4E6EB] dark:bg-[#3A3B3C] ${className}`}
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size, fontSize: Math.max(12, size * 0.36) }}
      className={`rounded-full shrink-0 flex items-center justify-center font-semibold bg-[#1877F2] text-white ${className}`}
      aria-label={name}
    >
      {initials || "U"}
    </div>
  );
}
