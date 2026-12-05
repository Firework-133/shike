import { createFileRoute, Outlet } from "@tanstack/react-router"

import { Footer } from "@/components/Common/Footer"
import { SiteHeader } from "@/components/Layout/SiteHeader"

export const Route = createFileRoute("/_layout")({
  component: Layout,
})

function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6 md:py-12">
          <Outlet />
        </div>
      </main>
      <Footer />
    </div>
  )
}
