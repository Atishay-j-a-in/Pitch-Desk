import {
  InputGuardrailTripwireTriggered,
  OutputGuardrailTripwireTriggered,
  run,
} from "@openai/agents";
import { ZodError } from "zod";

import { pitchDeckAgent } from "./pitch-deck-agent";
import { PitchDeckSchema, type PitchDeck } from "../schemas/pitch-deck";

export class PitchDeckGenerationError extends Error {
  readonly reason: string;

  constructor(message: string, reason: string, options?: ErrorOptions) {
    super(message, options);
    this.reason = reason;
    this.name = "PitchDeckGenerationError";
  }
}

function isGuardrailError(error: unknown): boolean {
  return (
    error instanceof InputGuardrailTripwireTriggered ||
    error instanceof OutputGuardrailTripwireTriggered
  );
}

function getGuardrailReason(error: unknown): string {
  if (
    error instanceof InputGuardrailTripwireTriggered ||
    error instanceof OutputGuardrailTripwireTriggered
  ) {
    const info: unknown = error.result.output.outputInfo;
    if (typeof info === "string") {
      return info;
    }

    if (
      typeof info === "object" &&
      info !== null &&
      "reason" in info &&
      typeof info.reason === "string"
    ) {
      return info.reason;
    }

    return "Pitch deck generation failed due to a guardrail violation.";
  }

  return "Pitch deck generation failed due to a guardrail violation.";
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return typeof error === "string" ? error : String(error);
}

function describeOutputError(error: unknown): string {
  if (error instanceof ZodError) {
    return error.issues
      .map((issue) => `${issue.path.join(".") || "output"}: ${issue.message}`)
      .join("; ");
  }

  return getErrorMessage(error);
}

export async function generatePitchDeck(projectIdea: string): Promise<PitchDeck> {
  let finalOutput: unknown;

  try {
    const result = await run(pitchDeckAgent, projectIdea.trim());
    finalOutput = result.finalOutput;
  } catch (error) {
    if (isGuardrailError(error)) {
      const reason = getGuardrailReason(error);
      throw new PitchDeckGenerationError(reason, reason, { cause: error });
    }

    const reason = getErrorMessage(error);
    throw new PitchDeckGenerationError(
      `The pitch-deck model request failed: ${reason}`,
      reason,
      { cause: error },
    );
  }

  try {
    return PitchDeckSchema.parse(finalOutput);
  } catch (error) {
    const reason = describeOutputError(error);
    throw new PitchDeckGenerationError(
      `The model returned a pitch deck that does not match the required format: ${reason}`,
      reason,
      { cause: error },
    );
  }
}
