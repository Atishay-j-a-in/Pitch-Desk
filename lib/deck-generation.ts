import "server-only";

import { inngest } from "@/inngest/client";

export async function queueDeckGeneration(deckId: string): Promise<void> {
  await inngest.send({
    name: "deck/generate",
    data: { deckId },
  });
}
