import { Link, useNavigate } from "@tanstack/react-router"
import { CalendarRange, ChevronDown, LogOut, Megaphone } from "lucide-react"

import type { UserPublic } from "@/client"
import { Logo } from "@/components/Common/Logo"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import useAuth from "@/hooks/useAuth"
import useCustomToast from "@/hooks/useCustomToast"
import { getInitials } from "@/utils"

const navItems = [
  { to: "/", label: "时间轴" },
  { to: "/events", label: "活动" },
  { to: "/publish", label: "发布" },
] as const

// 昵称没填时退回邮箱前缀，保证下拉按钮在任何账号下都有可读的名字。
function accountLabel(user: UserPublic): string {
  const fullName = user.full_name?.trim()
  return fullName ? fullName : user.email.split("@")[0]
}

export function SiteHeader() {
  const { user, isBootstrapping, logout } = useAuth()
  const navigate = useNavigate()
  const { showSuccessToast } = useCustomToast()

  const handleLogout = () => {
    logout()
    showSuccessToast("已退出登录")
    void navigate({ to: "/" })
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-3 md:px-6">
        <div className="flex items-center justify-between gap-4">
          <Logo />
          <Button asChild size="sm" className="md:hidden">
            <Link to="/publish">发布活动</Link>
          </Button>
        </div>

        <div className="flex items-center justify-between gap-4 md:justify-end md:gap-6">
          <nav aria-label="主导航" className="flex items-center gap-1">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.to === "/" }}
                className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground"
                activeProps={{
                  className: "bg-muted text-foreground",
                }}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Button asChild className="hidden md:inline-flex">
              <Link to="/publish">发布活动</Link>
            </Button>

            {isBootstrapping ? (
              <span
                aria-hidden="true"
                className="size-8 animate-pulse rounded-full bg-muted"
              />
            ) : user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-2 px-2"
                    aria-label={`账号菜单：${accountLabel(user)}`}
                  >
                    <Avatar className="size-6">
                      <AvatarFallback className="bg-ink-teal text-[11px] text-white">
                        {getInitials(accountLabel(user))}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden max-w-24 truncate sm:inline">
                      {accountLabel(user)}
                    </span>
                    <ChevronDown className="size-3.5 text-muted-foreground" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="max-w-48 truncate text-xs font-normal text-muted-foreground">
                    {user.email}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    {/* /my-events 路由由发布管理任务引入，本任务单独构建时还用不了 Typed Link，先用原生链接。 */}
                    <a href="/my-events">
                      <CalendarRange />
                      我的发布
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/publish">
                      <Megaphone />
                      发布活动
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={handleLogout}
                  >
                    <LogOut />
                    退出登录
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button asChild variant="outline" size="sm">
                <Link to="/login">登录</Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
