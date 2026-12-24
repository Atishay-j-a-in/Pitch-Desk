import { Suspense } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { connection } from "next/server";
import { AppShell } from "@/components/app-shell";
import { DeckStatusMark } from "@/components/deck-status";
import { getDecks } from "@/lib/decks";

export default function DecksPage() {
  return (
    <Suspense
      fallback={
        <AppShell active="decks">
          <main className="workspace history-workspace">
            <p className="loading-copy" role="status">Loading your saved decks…</p>
          </main>
        </AppShell>
      }
    >
      <DeckHistory />
    </Suspense>
  );
}

async function DeckHistory() {
  await connection();
  const decks = await getDecks();

  return (
    <AppShell active="decks">
      <main className="workspace history-workspace">
        <header className="workspace-header">
          <div>
            <h1>Your decks</h1>
            <p>Every pitch story you have started, in one place.</p>
          </div>
          <Link href="/" className="history-create-button">
            <Plus aria-hidden="true" size={16} />
            New deck
          </Link>
        </header>

        {decks.length === 0 ? (
          <section className="history-empty">
            <span className="proof-registration" aria-hidden="true">P</span>
            <h2>Your deck shelf is clear.</h2>
            <p>Start with your idea and your first pitch story will appear here.</p>
            <Link href="/" className="create-button">
              Create your first deck <ArrowUpRight aria-hidden="true" size={16} />
            </Link>
          </section>
        ) : (
          <section className="history-list" aria-label="Saved decks">
            <div className="history-list-head">
              <span>Pitch story</span>
              <span>Slides</span>
              <span>Status</span>
              <span>Updated</span>
              <span aria-hidden="true" />
            </div>
            {decks.map((deck) => (
              <Link className="history-row" href={`/decks/${deck.id}`} key={deck.id}>
                <span className="history-deck-name">
                  <strong>{deck.title || deck.idea.slice(0, 72)}</strong>
                  <span>{deck.idea.length > 110 ? `${deck.idea.slice(0, 107).trimEnd()}…` : deck.idea}</span>
                </span>
                <span className="history-count">{deck.slides.length.toString().padStart(2, "0")}</span>
                <DeckStatusMark status={deck.status} />
                <time className="history-date" dateTime={deck.updatedAt}>
                  {formatDate(deck.updatedAt)}
                </time>
                <ArrowUpRight aria-hidden="true" className="recent-arrow" size={16} />
              </Link>
            ))}
          </section>
        )}
      </main>
    </AppShell>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}
