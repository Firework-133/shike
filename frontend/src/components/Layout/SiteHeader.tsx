import { Link } from "@tanstack/react-router"

import { Logo } from "@/components/Common/Logo"
import { Button } from "@/components/ui/button"

const navItems = [
  { to: "/", label: "时间轴" },
  { to: "/events", label: "活动" },
  { to: "/publish", label: "发布" },
] as const

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-background/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between md:gap-6 md:px-6">
        <div className="flex items-center justify-between gap-4">
          <Logo />
          <Button asChild size="sm" className="md:hidden">
            <Link to="/publish">发布活动</Link>
          </Button>
        </div>
        <div className="flex items-center justify-between gap-4 md:justify-end md:gap-6">
          <nav aria-label="主导航" className="flex items-center gap-1 sm:gap-2">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.to === "/" }}
                className="rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground"
                activeProps={{
                  className: "bg-accent font-medium text-foreground",
                }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <Button asChild className="hidden md:inline-flex">
            <Link to="/publish">发布活动</Link>
          </Button>
        </div>
      </div>
    </header>
  )
}
