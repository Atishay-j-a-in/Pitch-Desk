"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, CircleAlert, LoaderCircle, RotateCcw } from "lucide-react";
import { DeckStatusMark } from "@/components/deck-status";
import { SlideImage } from "@/components/slide-image";
import { Button } from "@/components/ui/button";
import { DECK_STATUSES, type DeckView } from "@/lib/deck-types";

export function DeckDetail({ initialDeck }: { initialDeck: DeckView }) {
  const [deck, setDeck] = useState(initialDeck);
  const [pollError, setPollError] = useState("");
  const [retryError, setRetryError] = useState("");
  const [isRetrying, setIsRetrying] = useState(false);
  const isActive = deck.status === "PENDING" || deck.status === "GENERATING";

  useEffect(() => {
    if (!isActive) {
      return;
    }

    let active = true;
    let timeout: ReturnType<typeof setTimeout>;

    async function poll() {
      let shouldContinue = true;
      try {
        const response = await fetch(`/api/decks/${deck.id}`, { cache: "no-store" });
        const result: unknown = await response.json();

        if (!response.ok || !isDeckView(result)) {
          throw new Error(getError(result, "Could not refresh this deck's status."));
        }

        shouldContinue = result.status === "PENDING" || result.status === "GENERATING";
        if (active) {
          setDeck(result);
          setPollError("");
        }
      } catch (error) {
        if (active) {
          setPollError(
            error instanceof Error
              ? error.message
              : "Could not refresh this deck's status.",
          );
        }
      } finally {
        if (active && shouldContinue) {
          timeout = setTimeout(poll, 2500);
        }
      }
    }

    timeout = setTimeout(poll, 1200);
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [deck.id, isActive]);

  async function retryGeneration() {
    setIsRetrying(true);
    setRetryError("");
    try {
      const response = await fetch(`/api/decks/${deck.id}/retry`, { method: "POST" });
      const result: unknown = await response.json();
      if (!response.ok || !isDeckView(result)) {
        throw new Error(getError(result, "This deck could not be restarted."));
      }
      setDeck(result);
    } catch (error) {
      setRetryError(
        error instanceof Error ? error.message : "This deck could not be restarted.",
      );
    } finally {
      setIsRetrying(false);
    }
  }

  return (
    <main className="workspace detail-workspace">
      <Link href="/decks" className="back-link">
        <ArrowLeft aria-hidden="true" size={16} />
        All decks
      </Link>

      <header className="detail-header">
        <div>
          <p className="detail-label">Pitch deck proof</p>
          <h1>{deck.title || "Your pitch story"}</h1>
          <p className="detail-idea">{deck.idea}</p>
        </div>
        <DeckStatusMark status={deck.status} />
      </header>

      {isActive && (
        <section className="generation-panel" aria-live="polite">
          <div className="generation-heading">
            <span className="generation-mark" aria-hidden="true">
              <LoaderCircle className="animate-spin" size={19} />
            </span>
            <div>
              <h2>{deck.status === "PENDING" ? "Your deck is in the queue" : "Building your slides"}</h2>
              <p>
                {deck.status === "PENDING"
                  ? "We’ll start shaping the story shortly."
                  : "Your slide proof will appear here as each page is ready."}
              </p>
            </div>
          </div>
          <ol className="detail-steps">
            <li className={deck.title ? "detail-step complete" : "detail-step active"}>
              <span>01</span>
              <strong>Shape the story</strong>
              <span>{deck.title ? "Done" : "In progress"}</span>
            </li>
            <li className={deck.status === "COMPLETE" ? "detail-step complete" : deck.title ? "detail-step active" : "detail-step"}>
              <span>02</span>
              <strong>Build the slides</strong>
              <span>{deck.status === "COMPLETE" ? "Done" : deck.title ? "In progress" : "Next"}</span>
            </li>
            <li className={deck.status === "COMPLETE" ? "detail-step complete" : "detail-step"}>
              <span>03</span>
              <strong>Review the deck</strong>
              <span>{deck.status === "COMPLETE" ? "Ready" : "Next"}</span>
            </li>
          </ol>
          {pollError && (
            <p className="inline-error" role="alert">
              <CircleAlert aria-hidden="true" size={16} />
              {pollError} We’ll keep checking.
            </p>
          )}
        </section>
      )}

      {deck.status === "FAILED" && (
        <section className="failure-panel" role="alert">
          <CircleAlert aria-hidden="true" size={19} />
          <div>
            <h2>We couldn’t finish this deck.</h2>
            <p>{deck.error || "The generation service stopped unexpectedly."}</p>
            {retryError && <p className="retry-error">{retryError}</p>}
          </div>
          <Button
            type="button"
            onClick={retryGeneration}
            disabled={isRetrying}
            className="retry-button"
          >
            {isRetrying ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" size={16} />
            ) : (
              <RotateCcw aria-hidden="true" size={16} />
            )}
            Try again
          </Button>
        </section>
      )}

      {deck.slides.length > 0 ? (
        <section className="slide-proof-list" aria-label="Slides in this deck">
          <div className="slide-list-heading">
            <div>
              <h2>Slide proof</h2>
              <p>{deck.slides.length} {deck.slides.length === 1 ? "slide" : "slides"} saved in order</p>
            </div>
            {deck.status === "COMPLETE" && (
              <span className="proof-complete">Deck ready <ArrowUpRight aria-hidden="true" size={15} /></span>
            )}
          </div>
          {deck.slides.map((slide) => {
            const isTitleSlide = slide.order === 1;
            const points = slide.content.split("$*$").filter(Boolean);

            return (
              <article
                className={`presentation-slide${isTitleSlide ? " presentation-title-slide" : slide.order % 2 === 1 ? " presentation-image-right" : ""}`}
                key={slide.id}
                aria-label={`Slide ${slide.order}: ${slide.title}`}
              >
                {isTitleSlide ? (
                  <>
                    <div className="presentation-cover-art">
                      {slide.imageUrl && (
                        <SlideImage
                          src={slide.imageUrl}
                          alt={`Background artwork for ${slide.title}`}
                          className="presentation-cover-image"
                        />
                      )}
                    </div>
                    <div className="presentation-cover-shade" aria-hidden="true" />
                    <div className="presentation-cover-copy">
                      <span className="presentation-sequence">
                        {String(slide.order).padStart(2, "0")} / {String(deck.slides.length).padStart(2, "0")}
                      </span>
                      <h3>{deck.title || slide.title}</h3>
                      {points.map((point, index) => (
                        <p key={`${slide.id}-${index}`}>{point}</p>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="presentation-art">
                      {slide.imageUrl ? (
                        <SlideImage
                          src={slide.imageUrl}
                          alt={`Artwork for slide ${slide.order}: ${slide.title}`}
                          className="presentation-image"
                        />
                      ) : (
                        <span className="art-pending" role="img" aria-label="Artwork is not available yet">
                          <LoaderCircle aria-hidden="true" size={18} />
                        </span>
                      )}
                    </div>
                    <div className="presentation-copy">
                      <h3>{slide.title}</h3>
                      {points.length > 0 ? (
                        <ul className="presentation-points">
                          {points.map((point, index) => (
                            <li key={`${slide.id}-${index}`}>{point}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="slide-content-pending">Slide content is still being generated.</p>
                      )}
                      <span className="presentation-sequence">
                        {String(slide.order).padStart(2, "0")} / {String(deck.slides.length).padStart(2, "0")}
                      </span>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </section>
      ) : (
        !isActive && deck.status !== "FAILED" && (
          <section className="empty-proof detail-empty">
            <div>
              <span className="proof-registration" aria-hidden="true">P</span>
              <strong>No slide proof yet</strong>
              <span>Your deck does not have any saved slides.</span>
            </div>
          </section>
        )
      )}
    </main>
  );
}

function isDeckView(value: unknown): value is DeckView {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.status === "string" &&
    DECK_STATUSES.includes(candidate.status as (typeof DECK_STATUSES)[number]) &&
    Array.isArray(candidate.slides)
  );
}

function getError(value: unknown, fallback: string) {
  if (typeof value === "object" && value !== null && "error" in value) {
    const error = value.error;
    if (typeof error === "string") {
      return error;
    }
  }
  return fallback;
}
