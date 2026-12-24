import { prisma } from "@/lib/db";
import { getDeck } from "@/lib/decks";
import { queueDeckGeneration } from "@/lib/deck-generation";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ deckId: string }> },
) {
  const { deckId } = await params;
  const deck = await prisma.deck.findUnique({
    where: { id: deckId },
    select: { id: true, status: true },
  });

  if (!deck) {
    return Response.json({ error: "This deck could not be found." }, { status: 404 });
  }

  if (deck.status !== "FAILED") {
    return Response.json(
      { error: "Only a failed deck can be restarted." },
      { status: 409 },
    );
  }

  const restarted = await prisma.$transaction(async (transaction) => {
    const result = await transaction.deck.updateMany({
      where: { id: deckId, status: "FAILED" },
      data: { status: "PENDING", error: null, title: null },
    });

    if (result.count !== 1) {
      return false;
    }

    await transaction.slide.deleteMany({ where: { deckId } });
    return true;
  });

  if (!restarted) {
    return Response.json(
      { error: "This deck has already been restarted. Refresh to see its latest status." },
      { status: 409 },
    );
  }

  try {
    await queueDeckGeneration(deckId);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The generation service could not be reached.";
    await prisma.deck.update({
      where: { id: deckId },
      data: { status: "FAILED", error: message },
    });

    return Response.json(
      { error: `Generation could not restart: ${message}` },
      { status: 503 },
    );
  }

  const updatedDeck = await getDeck(deckId);
  if (!updatedDeck) {
    return Response.json({ error: "This deck could not be found." }, { status: 404 });
  }

  return Response.json(updatedDeck, {
    headers: { "Cache-Control": "no-store" },
  });
}
