import { prisma } from "@/lib/db";
import { inngest } from "../client";
import { generatePitchDeck, PitchDeckGenerationError } from "@/lib/agents/generate-pitch-deck";
import { generateAndUploadImage } from "@/lib/openai";
import { NonRetriableError } from "inngest";

export const generateDeck = inngest.createFunction(
    {
        id: "generate-deck",
        triggers: [{event: "deck/generate"}],
        onFailure: async ({ event, error }) => {
            const { deckId } = event.data.event.data;
            await prisma.deck.update({
                where: { id: deckId },
                data: { status: "FAILED", error: error.message }
            });
        },
    },
    async ({ event, step }) => {
        // Function implementation

        const { deckId } = event.data;
        const deck = await step.run("Fetch Deck", async () => {
            const record = await prisma.deck.findUnique({
                where: { id: deckId }
            });

            if(!record) {
                throw new Error(`Deck with ID ${deckId} not found.`);
            }
            return record;
        });

        try{
            await step.run("mark-generating", async () => {
                await prisma.deck.update({
                    where: { id: deckId },
                    data: { status: "GENERATING" }
                });
            });
            const pitchDeck = await step.run("run-agent", async () => {
                return generatePitchDeck(deck.idea);
            });

            await step.run("save-title", async () => {
                await prisma.deck.update({
                    where: { id: deckId },
                    data: { title: pitchDeck.deckTitle }
                });
            });

            for( let index = 0; index < pitchDeck.slides.length; index++ ) {
                const slide = pitchDeck.slides[index];
                const order = index + 1;
                const imageUrl = await step.run(`generate-image-${order}`, async () => {
                    return generateAndUploadImage(  slide.imagePrompt, order === 1);
                });
                
                await step.run(`save-slide-${order}`, async () => {
                    await prisma.slide.create({
                        data: {
                            deckId,
                            order,
                            title: slide.title,
                            content: slide.content?.join("$*$") || "",
                            imagePrompt: slide.imagePrompt,
                            imageUrl
                        }
                    });
                })
            }
            await step.run("mark-complete", async () => {
                await prisma.deck.update({
                    where: { id: deckId },
                    data: { status: "COMPLETE" }
                });
            });
            return { deckId, slideCount: pitchDeck.slides.length };
        } catch (error) {
            const message = error instanceof PitchDeckGenerationError ? error.message :
                            error instanceof Error ? error.message : "An unknown error occurred.";

            if( error instanceof PitchDeckGenerationError || error instanceof NonRetriableError) {
                await step.run("mark-error", async () => {
                    await prisma.deck.update({
                        where: { id: deckId },
                        data: { status: "FAILED", error: message }
                    });
                });
                throw new NonRetriableError(message);
            }

            throw error;
        }


      
    }
);
