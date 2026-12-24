import "server-only";

import { prisma } from "@/lib/db";
import type { DeckView } from "@/lib/deck-types";

function toDeckView(deck: {
  id: string;
  idea: string;
  title: string | null;
  status: DeckView["status"];
  error: string | null;
  createdAt: Date;
  updatedAt: Date;
  slides: DeckView["slides"];
}): DeckView {
  return {
    ...deck,
    createdAt: deck.createdAt.toISOString(),
    updatedAt: deck.updatedAt.toISOString(),
  };
}

const deckInclude = {
  slides: {
    select: {
      id: true,
      order: true,
      title: true,
      content: true,
      imageUrl: true,
    },
    orderBy: { order: "asc" as const },
  },
};

export async function getDeck(deckId: string): Promise<DeckView | null> {
  const deck = await prisma.deck.findUnique({
    where: { id: deckId },
    include: deckInclude,
  });

  return deck ? toDeckView(deck) : null;
}

export async function getDecks(take?: number): Promise<DeckView[]> {
  const decks = await prisma.deck.findMany({
    orderBy: { updatedAt: "desc" },
    ...(take ? { take } : {}),
    include: deckInclude,
  });

  return decks.map(toDeckView);
}
