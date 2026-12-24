import { run , InputGuardrailTripwireTriggered , OutputGuardrailTripwireTriggered} from "@openai/agents";

import { pitchDeckAgent } from "./pitch-deck-agent";
import { PitchDeckSchema , type PitchDeck} from "../schemas/pitch-deck";

export class PitchDeckGenerationError extends Error {
    readonly reason: string;

    constructor(message: string, reason: string) {
        super(message);
        this.reason = reason;
        this.name = "PitchDeckGenerationError";
    }
}

function isGaurdrailError( error : unknown ):boolean{
    return (error instanceof InputGuardrailTripwireTriggered || error instanceof OutputGuardrailTripwireTriggered);
}

function getGuardrailReason(error: unknown): string {
    if (error instanceof InputGuardrailTripwireTriggered || error instanceof OutputGuardrailTripwireTriggered) {
        const info = error.result.output.outputInfo as { reason : string } | undefined;
        return info?.reason ?? "Pitch deck generation failed due to guardrail violation.";
    }
    return "Pitch deck generation failed due to an unexpected error.";
}
function parseAgentOutput(output: unknown): PitchDeck {
    return PitchDeckSchema.parse(output);
}
export async function generatePitchDeck(projectIdea: string): Promise<PitchDeck> {
    const trimmedIdea = projectIdea.trim();
    try {
        const result = await run(pitchDeckAgent, trimmedIdea);

        return parseAgentOutput(result.finalOutput);
    } catch (error) {
        if (isGaurdrailError(error)) {
            const reason = getGuardrailReason(error);
            throw new PitchDeckGenerationError(reason , reason);
        }
        throw new PitchDeckGenerationError("Pitch deck generation failed due to an unexpected error.", "Pitch deck generation failed due to an unexpected error.");
    }
}
