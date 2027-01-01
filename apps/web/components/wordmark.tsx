import { MountainSnow } from "lucide-react"

export function Wordmark() {
  return (
    <div className="flex items-center gap-2 text-xl font-semibold tracking-tight">
      <MountainSnow className="size-8 text-primary" strokeWidth={2.5} />
      Summit
    </div>
  )
}
