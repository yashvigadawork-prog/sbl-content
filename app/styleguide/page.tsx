import { StyleguideDemo } from "./Demo";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

export const metadata = { title: "Styleguide" };

export default function StyleguidePage() {
  return (
    <div className="max-w-6xl">
      <div className="flex items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-[32px] font-bold tracking-[-0.02em] text-ink">Styleguide</h1>
          <p className="text-[15px] text-ink-2 mt-1">Every shared component, in the current theme. Switch themes to check both.</p>
        </div>
        <ThemeToggle />
      </div>
      <StyleguideDemo />
    </div>
  );
}
