import z from "zod";

export const SlideSchema = z.object({
  title: z.string().min(1, "Title is required"),
  content: z.array(z.string()).optional(),
  imagePrompt: z.string().optional(),
 
});

export const PitchDeckSchema = z.object({
    deckTitle: z.string().min(1, "Deck title is required"),
    slides: z.array(SlideSchema).min(1, "At least one slide is required"),
});

export type Slide = z.infer<typeof SlideSchema>;
export type PitchDeck = z.infer<typeof PitchDeckSchema>;