import { createFileRoute, Outlet } from "@tanstack/react-router"

import { Footer } from "@/components/Common/Footer"
import { SiteHeader } from "@/components/Layout/SiteHeader"
import { AuthProvider } from "@/hooks/useAuth"

export const Route = createFileRoute("/_layout")({
  component: Layout,
})

// 账号状态放在布局层：页头、登录页、发布页都从同一个 AuthProvider 读，避免各自重复请求。
function Layout() {
  return (
    <AuthProvider>
      <div className="flex min-h-screen flex-col bg-background">
        <SiteHeader />
        <main className="flex-1">
          <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6 md:py-12">
            <Outlet />
          </div>
        </main>
        <Footer />
      </div>
    </AuthProvider>
  )
}
