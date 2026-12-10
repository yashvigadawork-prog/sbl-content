"use client";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { Segmented } from "@/components/ui/Segmented";

type Mode = "light" | "dark" | "system";

/** Light / dark / system; next-themes remembers the choice. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const value = (mounted ? theme : "system") as Mode;
  return (
    <Segmented<Mode>
      size="sm"
      label="Colour theme"
      value={value}
      onChange={setTheme}
      options={[
        { value: "light", label: <Sun className="size-4" aria-label="Light" />, hint: "Light" },
        { value: "dark", label: <Moon className="size-4" aria-label="Dark" />, hint: "Dark" },
        { value: "system", label: <Monitor className="size-4" aria-label="System" />, hint: "Match system" },
      ]}
    />
  );
}
