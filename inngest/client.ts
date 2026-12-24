// src/inngest/client.ts
import { Inngest } from "inngest";

export const inngest = new Inngest({ id: "ai-desk" });

export type InngestEvents = {
    "deck/generate": {
        data:{
            deckId: string;
        }
    }
}