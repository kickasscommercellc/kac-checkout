"use client";
/** Knop "Meeting point": klapt de kaart in "Good to know" open en scrollt ernaartoe. */
export default function MeetLink({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <a
      className={className}
      href="#meet"
      onClick={(e) => {
        e.preventDefault();
        const d = document.getElementById("meet") as HTMLDetailsElement | null;
        if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth", block: "start" }); }
      }}
    >
      {children}
    </a>
  );
}
