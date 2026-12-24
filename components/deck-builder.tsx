"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CircleAlert, LoaderCircle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { DeckStatusMark } from "@/components/deck-status";
import { SlideImage } from "@/components/slide-image";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { DeckView } from "@/lib/deck-types";

export function DeckBuilder({ decks }: { decks: DeckView[] }) {
  const [idea, setIdea] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const latestDeck = decks[0] ?? null;

  async function createDeck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const trimmedIdea = idea.trim();
    if (trimmedIdea.length < 20) {
      setError("Add a little more detail about your idea before creating a deck.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/decks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea: trimmedIdea }),
      });
      const result: unknown = await response.json();

      if (!isRecord(result)) {
        throw new Error("The server returned an unexpected response. Please try again.");
      }

      if (!response.ok) {
        if (typeof result.deckId === "string") {
          router.push(`/decks/${result.deckId}`);
          return;
        }
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : "Your deck could not be started. Please try again.",
        );
      }

      if (typeof result.deckId !== "string") {
        throw new Error("The server did not return a deck ID. Please try again.");
      }

      router.push(`/decks/${result.deckId}`);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Your deck could not be started. Please try again.",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <AppShell active="new">
      <main className="workspace">
        <header className="workspace-header">
          <div>
            <h1>Build your pitch story</h1>
            <p>Start with the idea. Your slides come next.</p>
          </div>
          <span className="workspace-context">Workspace</span>
        </header>

        <div className="builder-grid">
          <section className="work-panel" aria-labelledby="idea-heading">
            <div className="panel-heading">
              <h2 id="idea-heading">What are you building?</h2>
              <p>A few clear sentences give the story a strong start.</p>
            </div>

            <form onSubmit={createDeck} className="idea-form">
              <label htmlFor="startup-idea">Startup idea</label>
              <Textarea
                id="startup-idea"
                name="idea"
                value={idea}
                onChange={(event) => setIdea(event.target.value.slice(0, 2000))}
                placeholder="Describe the problem, who has it, and how your idea helps."
                maxLength={2000}
                rows={7}
                disabled={isSubmitting}
                aria-describedby="idea-hint idea-count"
                className="idea-textarea"
              />
              <div className="idea-meta">
                <span id="idea-hint">Keep it specific; you can refine the deck later.</span>
                <span id="idea-count" aria-live="polite">
                  {idea.length.toLocaleString()} / 2,000
                </span>
              </div>
              {error && (
                <p className="form-error" role="alert">
                  <CircleAlert aria-hidden="true" size={16} />
                  <span>{error}</span>
                </p>
              )}
              <Button
                type="submit"
                disabled={isSubmitting}
                className="create-button"
              >
                {isSubmitting ? (
                  <>
                    <LoaderCircle aria-hidden="true" className="animate-spin" size={16} />
                    Starting your deck
                  </>
                ) : (
                  <>
                    Create my deck
                    <ArrowUpRight aria-hidden="true" size={16} />
                  </>
                )}
              </Button>
            </form>

            <ol className="build-steps" aria-label="Deck creation steps">
              <li className="build-step">
                <span className="step-marker step-marker-ready">01</span>
                <strong>Shape the story</strong>
                <span className="step-stamp">Ready</span>
              </li>
              <li className="build-step">
                <span className="step-marker">02</span>
                <span>Build the slides</span>
                <span className="step-next">Next</span>
              </li>
              <li className="build-step">
                <span className="step-marker">03</span>
                <span>Review the deck</span>
                <span className="step-next">Next</span>
              </li>
            </ol>
          </section>

          <section className="work-panel proof-panel" aria-labelledby="proof-heading">
            <div className="panel-heading">
              <h2 id="proof-heading">Your deck proof</h2>
              <p>Slide previews and review marks appear as your deck is created.</p>
            </div>
            {latestDeck ? (
              <LatestDeckPreview deck={latestDeck} />
            ) : (
              <div className="empty-proof">
                <div>
                  <span className="proof-registration" aria-hidden="true">P</span>
                  <strong>No deck to review yet</strong>
                  <span>Write your startup idea to begin.</span>
                </div>
              </div>
            )}
          </section>
        </div>

        {decks.length > 0 && (
          <section className="recent-section" aria-labelledby="recent-heading">
            <div className="section-title-row">
              <div>
                <h2 id="recent-heading">Recent decks</h2>
                <p>Your saved pitch work, ready when you are.</p>
              </div>
              <Link className="text-link" href="/decks">
                All decks <ArrowUpRight aria-hidden="true" size={15} />
              </Link>
            </div>
            <div className="recent-list">
              {decks.slice(0, 3).map((deck) => (
                <Link className="recent-row" href={`/decks/${deck.id}`} key={deck.id}>
                  <span className="recent-number">
                    {String(deck.slides.length || "—").padStart(2, "0")}
                  </span>
                  <span className="recent-copy">
                    <strong>{deck.title || shortIdea(deck.idea)}</strong>
                    <span>{deck.slides.length} slides · Updated {formatDate(deck.updatedAt)}</span>
                  </span>
                  <DeckStatusMark status={deck.status} />
                  <ArrowUpRight aria-hidden="true" className="recent-arrow" size={16} />
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </AppShell>
  );
}

function LatestDeckPreview({ deck }: { deck: DeckView }) {
  const firstSlide = deck.slides[0];

  return (
    <div className="latest-proof">
      <div className="latest-proof-head">
        <span className="proof-index">{String(deck.slides.length).padStart(2, "0")}</span>
        <DeckStatusMark status={deck.status} />
      </div>
      {firstSlide?.imageUrl ? (
        <SlideImage
          src={firstSlide.imageUrl}
          alt={`Artwork for ${firstSlide.title}`}
          className="latest-image"
        />
      ) : (
        <div className="proof-image-placeholder">
          <span className="proof-registration" aria-hidden="true">P</span>
          <span>
            {deck.status === "FAILED"
              ? "This deck needs another pass."
              : deck.status === "COMPLETE"
                ? "Your slides are ready to inspect."
                : "Your slide proof is taking shape."}
          </span>
        </div>
      )}
      <div className="latest-proof-foot">
        <div>
          <strong>{firstSlide?.title || deck.title || shortIdea(deck.idea)}</strong>
          <span>{deck.slides.length} {deck.slides.length === 1 ? "slide" : "slides"} in this deck</span>
        </div>
        <Link href={`/decks/${deck.id}`} aria-label="Open the latest deck">
          <ArrowUpRight aria-hidden="true" size={17} />
        </Link>
      </div>
    </div>
  );
}

function shortIdea(idea: string) {
  return idea.length > 74 ? `${idea.slice(0, 71).trimEnd()}…` : idea;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
