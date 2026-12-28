import React, { createContext, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark";

interface ThemeContextType {
  theme: Theme;
  toggleTheme?: () => void;
  switchable: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function isChristmasSeason(date: Date) {
  return date.getMonth() === 11;
}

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
  const [isChristmasTheme, setIsChristmasTheme] = useState(() => isChristmasSeason(new Date()));
  const [theme, setTheme] = useState<Theme>(() => {
    if (switchable) {
      const stored = localStorage.getItem("theme");
      return (stored as Theme) || defaultTheme;
    }
    return defaultTheme;
  });

  useEffect(() => {
    const updateChristmasTheme = () => setIsChristmasTheme(isChristmasSeason(new Date()));
    updateChristmasTheme();
    const timer = window.setInterval(updateChristmasTheme, 30_000);
    return () => window.clearInterval(timer);
  }, []);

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

    root.classList.toggle("seasonal-holidays", isChristmasTheme);
  }, [theme, switchable, isChristmasTheme]);

  const toggleTheme = switchable
    ? () => {
        setTheme(prev => (prev === "light" ? "dark" : "light"));
      }
    : undefined;

  return (
      <ThemeContext.Provider value={{ theme, toggleTheme, switchable }}>
      {isChristmasTheme && <div className="christmas-snowfall" aria-hidden="true">{Array.from({ length: 16 }, (_, index) => <span key={index} style={{ ["--snow-left" as string]: `${(index * 61) % 101}%`, ["--snow-delay" as string]: `${(index % 7) * -1.8}s`, ["--snow-duration" as string]: `${10 + (index % 5)}s`, ["--snow-size" as string]: `${10 + (index % 4) * 2}px` }} />)}</div>}
      {isChristmasTheme && <div className="christmas-snowmen" aria-hidden="true">
        <span className="christmas-snowman christmas-snowman-left">☃️</span>
        <span className="christmas-snowman christmas-snowman-right">☃️</span>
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
