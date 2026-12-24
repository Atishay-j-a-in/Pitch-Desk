import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { DeckDetail } from "@/components/deck-detail";
import { getDeck } from "@/lib/decks";

export default function DeckPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <AppShell active="decks">
          <main className="workspace detail-workspace">
            <p className="loading-copy" role="status">Loading this deck…</p>
          </main>
        </AppShell>
      }
    >
      <DeckContent params={params} />
    </Suspense>
  );
}

async function DeckContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const deck = await getDeck(id);

  if (!deck) {
    notFound();
  }

  return (
    <AppShell active="decks">
      <DeckDetail initialDeck={deck} />
    </AppShell>
  );
}
