import { Suspense } from "react";
import { connection } from "next/server";
import { AppShell } from "@/components/app-shell";
import { DeckBuilder } from "@/components/deck-builder";
import { getDecks } from "@/lib/decks";

export default function Home() {
  return (
    <Suspense
      fallback={
        <AppShell active="new">
          <main className="workspace">
            <p className="loading-copy" role="status">Loading your workspace…</p>
          </main>
        </AppShell>
      }
    >
      <Workspace />
    </Suspense>
  );
}

async function Workspace() {
  await connection();
  const decks = await getDecks(3);

  return <DeckBuilder decks={decks} />;
}
