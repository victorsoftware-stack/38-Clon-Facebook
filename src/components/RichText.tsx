"use client";

import Link from "next/link";

export function RichText({ text }: { text: string }) {
  const parts = text.split(/(@[a-zA-Z0-9_]{2,30})/g);
  return (
    <span className="whitespace-pre-wrap break-words">
      {parts.map((part, idx) => {
        if (/^@[a-zA-Z0-9_]{2,30}$/.test(part)) {
          const username = part.slice(1).toLowerCase();
          return (
            <Link
              key={idx}
              href={`/profile/${username}`}
              className="font-semibold text-[#1877F2] dark:text-[#4599FF] hover:underline"
            >
              {part}
            </Link>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </span>
  );
}
