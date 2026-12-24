import { getDeck } from "@/lib/decks";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ deckId: string }> },
) {
  const { deckId } = await params;
  const deck = await getDeck(deckId);

  if (!deck) {
    return Response.json({ error: "This deck could not be found." }, { status: 404 });
  }

  return Response.json(deck, {
    headers: { "Cache-Control": "no-store" },
  });
}
