import { useCallback, useEffect, useState } from "react"

export type Theme = "light" | "dark"

const KEY = "studio-theme"

function saved(): Theme | null {
  try {
    const value = window.localStorage.getItem(KEY)
    return value === "light" || value === "dark" ? value : null
  } catch {
    return null
  }
}

/** The owner's choice if they made one, otherwise what the computer is set to. index.html applies the same rule before the page draws. */
function initial(): Theme {
  return saved() ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
}

export function useTheme(): { theme: Theme; setTheme: (theme: Theme) => void } {
  const [theme, set] = useState<Theme>(initial)

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
  }, [theme])

  const setTheme = useCallback((next: Theme) => {
    set(next)
    try {
      window.localStorage.setItem(KEY, next)
    } catch {
      /* private window: the choice lasts until the page closes */
    }
  }, [])

  return { theme, setTheme }
}

/** A small yes/no setting remembered on this computer, such as whether the menu is collapsed. */
export function useRemembered(key: string, fallback: boolean): [boolean, (value: boolean) => void] {
  const [value, set] = useState(() => {
    try {
      const stored = window.localStorage.getItem(key)
      return stored === null ? fallback : stored === "1"
    } catch {
      return fallback
    }
  })
  const remember = useCallback(
    (next: boolean) => {
      set(next)
      try {
        window.localStorage.setItem(key, next ? "1" : "0")
      } catch {
        /* not remembered */
      }
    },
    [key],
  )
  return [value, remember]
}
