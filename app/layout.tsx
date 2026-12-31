import type React from "react"
import type { Metadata } from "next/types"
import { Inter } from "next/font/google"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import Header from "@/components/header"
import { Suspense } from "react"
import Loading from "@/components/loading"
import CursorGlow from "@/components/cursor-glow"
import SpiderToggle from "@/components/spider-toggle"
import { Toaster } from "@/components/ui/toaster"

const inter = Inter({ subsets: ["latin"] })

// Rebuild the page at most once a day so the footer year stays current
export const revalidate = 86400

export const metadata: Metadata = {
  title: "Ajeet Singh - Software Developer",
  description: "Portfolio website of Ajeet Singh, a Software Developer",
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any', type: 'image/x-icon' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <Suspense fallback={<Loading />}>
            <Header />
            <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">{children}</main>
            <footer className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 text-center text-sm text-muted-foreground">
              © {new Date().getFullYear()} Singh. All rights reserved.
            </footer>
          </Suspense>
          <Toaster />
          <CursorGlow />
          <SpiderToggle />
        </ThemeProvider>
      </body>
    </html>
  )
}