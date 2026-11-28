export function Logo({ small = false }: { small?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <span className={`relative grid place-items-center rounded-xl bg-white/[0.06] ring-1 ring-white/10 ${small ? "h-7 w-7" : "h-9 w-9"}`}>
        <span className={`rounded-full border-2 border-mint ${small ? "h-3.5 w-3.5" : "h-4.5 w-4.5"}`} />
        <span className="absolute h-1.5 w-1.5 rounded-full bg-mint" />
      </span>
      <span className={`font-semibold tracking-tight text-white ${small ? "text-[15px]" : "text-lg"}`}>
        merket
      </span>
    </div>
  );
}
