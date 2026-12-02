"use client"

import { useEffect } from "react"

/** Opens the ready text straight away, with a button in case the phone blocks the automatic open. */
export function OpenText({ href, name, phone, via, body }: { href: string; name: string; phone: string; via: string; body: string }) {
  useEffect(() => {
    window.location.href = href
  }, [href])
  return (
    <div>
      <p className="text-[13px] font-semibold tracking-wide text-[#5b6075] uppercase">Text {name}</p>
      <p className="mt-1 text-[15px] text-[#5b6075]">{phone}</p>
      <p className="mt-5 rounded-xl bg-[#f4f6ff] p-4 text-[16px] leading-relaxed">{body}</p>
      <a
        href={href}
        className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#1a37ff] text-[16px] font-semibold text-white"
      >
        Open in {via}
      </a>
    </div>
  )
}
