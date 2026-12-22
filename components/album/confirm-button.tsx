"use client";

// A submit button that asks first. Used for actions that affect customers.
export default function ConfirmButton({
  label,
  message,
  className,
}: {
  label: string;
  message: string;
  className?: string;
}) {
  return (
    <button
      type="submit"
      className={
        className ??
        "inline-flex min-h-11 items-center justify-center rounded-2xl border border-white/10 bg-[#1c1c20] px-5 text-sm text-zinc-100 transition hover:bg-[#26262b]"
      }
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {label}
    </button>
  );
}
