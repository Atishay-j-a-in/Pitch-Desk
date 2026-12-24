export const DECK_STATUSES = [
  "PENDING",
  "GENERATING",
  "COMPLETE",
  "FAILED",
] as const;

export type DeckStatus = (typeof DECK_STATUSES)[number];

export type DeckView = {
  id: string;
  idea: string;
  title: string | null;
  status: DeckStatus;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  slides: {
    id: string;
    order: number;
    title: string;
    content: string;
    imageUrl: string | null;
  }[];
};
