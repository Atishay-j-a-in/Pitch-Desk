import { z } from "zod";
import { prisma } from "@/lib/db";
import { queueDeckGeneration } from "@/lib/deck-generation";

const createDeckSchema = z.object({
  idea: z.string().trim().min(20, "Add a little more detail about your idea.").max(
    2000,
    "Keep your idea under 2,000 characters.",
  ),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send your idea as valid JSON." }, { status: 400 });
  }

  const parsed = createDeckSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Check your idea and try again." },
      { status: 400 },
    );
  }

  const deck = await prisma.deck.create({
    data: { idea: parsed.data.idea },
    select: { id: true },
  });

  try {
    await queueDeckGeneration(deck.id);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The generation service could not be reached.";
    await prisma.deck.update({
      where: { id: deck.id },
      data: { status: "FAILED", error: message },
    });

    return Response.json(
      {
        deckId: deck.id,
        error: `The deck was saved, but generation could not start: ${message}`,
      },
      { status: 503 },
    );
  }

  return Response.json({ deckId: deck.id }, { status: 201 });
}
