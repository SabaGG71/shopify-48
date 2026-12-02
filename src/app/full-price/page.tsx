import type { Metadata } from "next"
import { FullPriceView } from "@/components/funnel/views"
import "@/app/(home)/demo.css"

export const metadata: Metadata = { title: "Let's rebuild it anyway | LocalEyes", robots: { index: false, follow: false } }

export default function FullPricePage() {
  return <FullPriceView theme="home" />
}
