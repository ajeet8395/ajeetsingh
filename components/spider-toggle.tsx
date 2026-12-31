"use client"

import { useEffect, useState } from "react"
import Spider from "@/components/spider"

const STORAGE_KEY = "spider-hidden"

export default function SpiderToggle() {
  // null until mounted: the saved choice and motion settings only exist in the browser
  const [hidden, setHidden] = useState<boolean | null>(null)

  useEffect(() => {
    // The spider stays away for visitors who prefer reduced motion, so there is nothing to toggle
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    let saved = false
    try {
      saved = window.localStorage.getItem(STORAGE_KEY) === "1"
    } catch {
      // Storage can be blocked; the button still works for this visit
    }
    setHidden(saved)
  }, [])

  if (hidden === null) return null

  const toggle = () => {
    const next = !hidden
    setHidden(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0")
    } catch {
      // Not remembered, but still applied
    }
  }

  return (
    <>
      {!hidden && <Spider />}
      <button
        type="button"
        onClick={toggle}
        className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border bg-background/80 px-4 py-2 text-sm font-medium shadow-lg backdrop-blur transition-colors hover:border-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        {hidden ? "Show spider" : "Hide spider"}
      </button>
    </>
  )
}
