import { type ColorScheme, themeForChoice, type ThemeTokens } from "@via-mx/shared/theme";
import { DEFAULT_UI_THEME, resolvePalette, type PaletteName, type UiTheme } from "@via-mx/shared/theme/mode";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";

import { getStoredUiTheme, storeUiTheme } from "@/lib/theme/ui-theme-store";

const ThemeContext = createContext<ThemeTokens | null>(null);

interface UiThemeControls {
  choice: UiTheme;
  /** The palette actually on screen: the choice, or what Auto resolves to right now. */
  palette: PaletteName;
  setChoice: (next: UiTheme) => void;
}

const UiThemeContext = createContext<UiThemeControls | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const scheme = (useColorScheme() ?? "light") as ColorScheme;
  const [choice, setChoiceState] = useState<UiTheme>(DEFAULT_UI_THEME);

  useEffect(() => {
    let active = true;
    void getStoredUiTheme().then((stored) => {
      if (active) setChoiceState(stored);
    });
    return () => {
      active = false;
    };
  }, []);

  const setChoice = useCallback((next: UiTheme) => {
    setChoiceState(next);
    void storeUiTheme(next);
  }, []);

  const tokens = useMemo(() => themeForChoice(choice, scheme), [choice, scheme]);
  const controls = useMemo(
    () => ({ choice, palette: resolvePalette(choice, scheme), setChoice }),
    [choice, scheme, setChoice],
  );

  return (
    <UiThemeContext.Provider value={controls}>
      <ThemeContext.Provider value={tokens}>{children}</ThemeContext.Provider>
    </UiThemeContext.Provider>
  );
}

export function useTheme(): ThemeTokens {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used within ThemeProvider");
  return value;
}

export function useUiTheme(): UiThemeControls {
  const value = useContext(UiThemeContext);
  if (!value) throw new Error("useUiTheme must be used within ThemeProvider");
  return value;
}
