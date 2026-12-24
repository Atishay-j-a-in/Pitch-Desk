import Link from "next/link";
import { Files, Plus } from "lucide-react";
import type { ReactNode } from "react";

type AppShellProps = {
  active: "new" | "decks";
  children: ReactNode;
};

const navigation = [
  { href: "/", label: "New deck", key: "new", icon: Plus },
  { href: "/decks", label: "Your decks", key: "decks", icon: Files },
] as const;

export function AppShell({ active, children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-[#f3f4f2] text-[#182329]">
      <aside className="app-rail">
        <Link className="brand-lockup" href="/" aria-label="Pitch Desk home">
          <span className="brand-name">Pitch Desk</span>
          <span className="brand-caption">Deck studio</span>
        </Link>
        <nav className="rail-nav" aria-label="Main navigation">
          {navigation.map(({ href, label, key, icon: Icon }) => (
            <Link
              key={key}
              href={href}
              aria-current={active === key ? "page" : undefined}
              className={`rail-link${active === key ? " rail-link-active" : ""}`}
            >
              <Icon aria-hidden="true" size={17} strokeWidth={1.8} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="rail-note">
          <span className="rail-note-mark" aria-hidden="true">P</span>
          <span>Investor deck workspace</span>
        </div>
      </aside>
      <div className="app-main">{children}</div>
    </div>
  );
}
