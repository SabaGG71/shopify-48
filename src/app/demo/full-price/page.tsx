import type { Metadata } from "next"
import { FullPriceView } from "@/components/funnel/views"
import "../d1.css"

export const metadata: Metadata = { title: "Let's rebuild it anyway | LocalEyes", robots: { index: false, follow: false } }

export default function DemoFullPricePage() {
  return <FullPriceView theme="demo" />
}
