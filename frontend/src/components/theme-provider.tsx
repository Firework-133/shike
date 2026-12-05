import { createContext, type ReactNode, useContext } from "react"

// 本版锁定浅色主题（PLAN §4.9），保留 Provider 是为了 shadcn 的 sonner 仍能读到 theme。
type Theme = "light"

type ThemeProviderState = {
  theme: Theme
  resolvedTheme: Theme
  setTheme: (theme: Theme) => void
}

const initialState: ThemeProviderState = {
  theme: "light",
  resolvedTheme: "light",
  setTheme: () => null,
}

const ThemeProviderContext = createContext<ThemeProviderState>(initialState)

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeProviderContext.Provider value={initialState}>
      {children}
    </ThemeProviderContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeProviderContext)
