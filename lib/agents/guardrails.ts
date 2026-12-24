import { Agent, OpenAIChatCompletionsModel, run , type InputGuardrail , type OutputGuardrail } from "@openai/agents";
import z from "zod";
import { getOpenAIClient } from "../openai";
import { PitchDeckSchema } from "../schemas/pitch-deck";


function getInputGuardrails( input : string | unknown[]) : string {

    if( typeof input === 'string' ) {
        return input;
    }
    return JSON.stringify(input);
}

export const validProjectIdeaGuardrail:InputGuardrail = {
    name: "validProjectIdeaGuardrail",
    execute: async ({input}) => {
        const text = getInputGuardrails(input);
        const tooShort = text.length < 20;

        return {
            tripwireTriggered: tooShort,
            outputInfo: tooShort ? "Input is too short. Please provide a more detailed project idea." : undefined,
        };
    }
};

const QualityCheckSchema = z.object({
    isValid: z.boolean(),
    reason: z.string().optional(),
});

const qualityCheckerAgent = new Agent({
    name: "Quality Checker",
    instructions: `you review pitch deck JSON 
    Return isValid : false if ANY of these are true:
    - Profanity or offensive content is detected in any of the slides.
    - Placeholder text like "TBD" , "lorem ipsum" or "insert text here" is present in any of the slides.
    - slides with empty content or missing imagePrompt.
    - content that is clearly not a business idea or is irrelevant to the provided project idea.

    otherwise return isValid : true
    If invalid return reason : "reason for invalidity"`,
    model: new OpenAIChatCompletionsModel(getOpenAIClient(), 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free'),
    outputType: QualityCheckSchema,
});

export const pitchDeckQualityGuardrail: OutputGuardrail<typeof PitchDeckSchema> = {
    name: "pitchDeckQualityGuardrail",
    execute: async ({agentOutput}) => {
        const deskJson = JSON.stringify(agentOutput);
        const checkResult = await run(qualityCheckerAgent, deskJson);
        const check = QualityCheckSchema.parse(checkResult.finalOutput);
        const isValid = check.isValid;

        return {
            tripwireTriggered: !isValid,
            outputInfo: !isValid ? check.reason : undefined,
        };
    }
}