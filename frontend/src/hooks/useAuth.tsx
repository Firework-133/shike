import { useQuery, useQueryClient } from "@tanstack/react-query"
import { isAxiosError } from "axios"
import * as React from "react"
import { toast } from "sonner"
import { z } from "zod"

import { LoginService, type UserPublic, UsersService } from "@/client"
import { client } from "@/client/client.gen"

const TOKEN_STORAGE_KEY = "shike_access_token"
const CURRENT_USER_QUERY_KEY = ["currentUser"] as const

// 登录页与注册页共用同一份搜索参数：redirect 只用于登录成功后回到原页面。
export const authSearchSchema = z.object({
  redirect: z.string().optional().catch(undefined),
})

// 只接受站内路径，避免 /login?redirect=https://evil.example 这类开放重定向。
export function safeRedirect(raw: string | undefined): string {
  if (!raw?.startsWith("/") || raw.startsWith("//")) {
    return "/"
  }
  // 已登录还回到登录/注册页只会看到空转的表单，直接回首页。
  if (/^\/(login|signup)(\?|$)/.test(raw)) {
    return "/"
  }
  return raw
}

function readAccessToken(): string | null {
  return window.localStorage.getItem(TOKEN_STORAGE_KEY)
}

function writeAccessToken(token: string | null) {
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY)
  }
}

let authInterceptorsInstalled = false
let redirectingToLogin = false

function isAuthEndpoint(url: string): boolean {
  return url.includes("/login/access-token") || url.includes("/users/signup")
}

function handleUnauthorized(url: string) {
  // 登录、注册接口自身的 401 是表单错误，交给页面提示；在这里跳转会造成刷新死循环。
  if (isAuthEndpoint(url)) {
    return
  }

  const hadToken = readAccessToken() !== null
  writeAccessToken(null)

  // 启动时用旧 token 探测 /users/me 失败属于正常的会话过期，静默清掉即可，不打断匿名浏览。
  if (url.includes("/users/me")) {
    return
  }

  if (redirectingToLogin) {
    return
  }
  const { pathname } = window.location
  if (pathname === "/login" || pathname === "/signup") {
    return
  }

  redirectingToLogin = true
  toast.error(hadToken ? "登录已过期，请重新登录" : "请先登录")
  const current = pathname + window.location.search
  window.location.assign(`/login?redirect=${encodeURIComponent(current)}`)
}

/**
 * 把 token 注入生成客户端的 axios 实例，并统一处理 401。
 * 必须在首屏请求发出前调用，所以放在 main.tsx 里而不是 React 生命周期里。
 */
export function installAuthInterceptors() {
  if (authInterceptorsInstalled) {
    return
  }
  authInterceptorsInstalled = true

  client.instance.interceptors.request.use((config) => {
    const token = readAccessToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  })

  client.instance.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
      if (isAxiosError(error) && error.response?.status === 401) {
        handleUnauthorized(error.config?.url ?? "")
      }
      return Promise.reject(error)
    },
  )
}

type AuthContextValue = {
  user: UserPublic | undefined
  isAuthenticated: boolean
  isBootstrapping: boolean
  login: (email: string, password: string) => Promise<void>
  register: (fullName: string, email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = React.createContext<AuthContextValue | null>(null)

async function fetchCurrentUser(): Promise<UserPublic> {
  const response = await UsersService.readUserMe()
  return response.data
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()
  const [token, setToken] = React.useState<string | null>(() =>
    readAccessToken(),
  )

  const currentUserQuery = useQuery({
    queryKey: CURRENT_USER_QUERY_KEY,
    queryFn: fetchCurrentUser,
    // 没有 token 时请求必然 401，所以只在本地说有 token 时才拉当前用户。
    enabled: token !== null,
    retry: false,
    staleTime: 5 * 60 * 1000,
  })

  // 401 拦截器只清了 localStorage；这里同步 React 状态，避免 token 已失效但界面仍显示登录态。
  const currentUserError = currentUserQuery.error
  React.useEffect(() => {
    if (
      token &&
      isAxiosError(currentUserError) &&
      currentUserError.response?.status === 401
    ) {
      writeAccessToken(null)
      setToken(null)
      queryClient.removeQueries({ queryKey: CURRENT_USER_QUERY_KEY })
    }
  }, [currentUserError, queryClient, token])

  const login = React.useCallback(
    async (email: string, password: string) => {
      const response = await LoginService.loginAccessToken({
        body: { username: email.trim(), password },
      })
      const accessToken = response.data.access_token
      writeAccessToken(accessToken)
      setToken(accessToken)
      // 先把当前用户拉进缓存，跳转后的页头能直接显示昵称，而不是先闪一下「登录」。
      await queryClient.fetchQuery({
        queryKey: CURRENT_USER_QUERY_KEY,
        queryFn: fetchCurrentUser,
        staleTime: 5 * 60 * 1000,
      })
      // 匿名期拉过的列表和详情都要以登录身份重新取一次。
      await queryClient.invalidateQueries({
        predicate: (query) => query.queryKey[0] !== "currentUser",
      })
    },
    [queryClient],
  )

  const register = React.useCallback(
    async (fullName: string, email: string, password: string) => {
      await UsersService.registerUser({
        body: {
          full_name: fullName.trim(),
          email: email.trim(),
          password,
        },
      })
      // 注册接口只返回用户信息、不返回 token，所以注册成功后直接走一次登录。
      await login(email, password)
    },
    [login],
  )

  const logout = React.useCallback(() => {
    writeAccessToken(null)
    setToken(null)
    queryClient.removeQueries({ queryKey: CURRENT_USER_QUERY_KEY })
    // 「我的发布」等按登录用户取数的列表在退出后必须重新请求。
    void queryClient.invalidateQueries({
      predicate: (query) => query.queryKey[0] !== "currentUser",
    })
  }, [queryClient])

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user: token ? currentUserQuery.data : undefined,
      isAuthenticated: token !== null && Boolean(currentUserQuery.data),
      isBootstrapping: token !== null && currentUserQuery.isPending,
      login,
      register,
      logout,
    }),
    [
      login,
      logout,
      register,
      token,
      currentUserQuery.data,
      currentUserQuery.isPending,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = React.useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth 必须在 AuthProvider 内部使用")
  }
  return context
}

export default useAuth
