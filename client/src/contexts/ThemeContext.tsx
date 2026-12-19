import React, { createContext, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark";

interface ThemeContextType {
  theme: Theme;
  toggleTheme?: () => void;
  switchable: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
  switchable?: boolean;
}

export function ThemeProvider({
  children,
  defaultTheme = "light",
  switchable = false,
}: ThemeProviderProps) {
  const [isChristmasTheme] = useState(() => {
    const month = new Date().getMonth();
    const day = new Date().getDate();
    return month === 11 || (month === 0 && day <= 7);
  });
  const [theme, setTheme] = useState<Theme>(() => {
    if (switchable) {
      const stored = localStorage.getItem("theme");
      return (stored as Theme) || defaultTheme;
    }
    return defaultTheme;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }

    if (switchable) {
      localStorage.setItem("theme", theme);
    }

    const month = new Date().getMonth();
    const day = new Date().getDate();
    const isHolidaySeason = month === 11 || (month === 0 && day <= 7);
    root.classList.toggle("seasonal-holidays", isHolidaySeason);
  }, [theme, switchable]);

  const toggleTheme = switchable
    ? () => {
        setTheme(prev => (prev === "light" ? "dark" : "light"));
      }
    : undefined;

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, switchable }}>
      {isChristmasTheme && <div className="christmas-snowfall" aria-hidden="true">{Array.from({ length: 28 }, (_, index) => <span key={index} style={{ ["--snow-left" as string]: `${(index * 37) % 101}%`, ["--snow-delay" as string]: `${(index % 9) * -1.7}s`, ["--snow-duration" as string]: `${8 + (index % 6)}s`, ["--snow-size" as string]: `${10 + (index % 5) * 2}px` }} />)}</div>}
      {isChristmasTheme && <div className="christmas-characters" aria-hidden="true">
        <span className="christmas-snowman christmas-snowman-left">☃️</span>
        <span className="christmas-snowman christmas-snowman-right">☃️</span>
        <span className="christmas-hat christmas-hat-left">🎅</span>
        <span className="christmas-hat christmas-hat-center">🎅</span>
        <span className="christmas-hat christmas-hat-right">🎅</span>
      </div>}
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return context;
}
