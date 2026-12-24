import 'dotenv/config';
import OpenAI from 'openai';
import {
  Agent,
  OpenAIChatCompletionsModel,
  run,
  setTracingDisabled,
  tool,
} from '@openai/agents';
import { z } from 'zod';

const modelId = 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free';
const apiKey = process.env.OPENROUTER_API_KEY;
const baseURL = process.env.BASE_URL;

if (!apiKey) {
  throw new Error('OPENROUTER_API_KEY is missing from the environment.');
}

if (!baseURL) {
  throw new Error('BASE_URL is missing from the environment.');
}

const endpoint = new URL(baseURL);
if (
  endpoint.protocol !== 'https:' ||
  endpoint.hostname !== 'openrouter.ai' ||
  endpoint.pathname.replace(/\/+$/, '') !== '/api/v1'
) {
  throw new Error('BASE_URL must point to https://openrouter.ai/api/v1.');
}

const client = new OpenAI({
  apiKey,
  baseURL: endpoint.toString().replace(/\/+$/, ''),
});

const toolCalls: string[] = [];

const addNumbers = tool({
  name: 'add_numbers',
  description: 'Add two numbers and return their sum.',
  parameters: z.object({
    a: z.number(),
    b: z.number(),
  }),
  execute: async ({ a, b }) => {
    toolCalls.push('add_numbers');
    return a + b;
  },
});

const subtractNumbers = tool({
  name: 'subtract_numbers',
  description: 'Subtract the second number from the first number.',
  parameters: z.object({
    a: z.number(),
    b: z.number(),
  }),
  execute: async ({ a, b }) => {
    toolCalls.push('subtract_numbers');
    return a - b;
  },
});

const divideNumbers = tool({
  name: 'divide_numbers',
  description: 'Divide the first number by the second number.',
  parameters: z.object({
    a: z.number(),
    b: z.number(),
  }),
  execute: async ({ a, b }) => {
    if (b === 0) {
      throw new Error('Cannot divide by zero.');
    }

    toolCalls.push('divide_numbers');
    return a / b;
  },
});

const agent = new Agent({
  name: 'OpenRouter tool-call test',
  instructions:
    'For arithmetic requests, call the matching tool: add_numbers, subtract_numbers, or divide_numbers. Report the result.',
  model: new OpenAIChatCompletionsModel(client, modelId),
  tools: [addNumbers, subtractNumbers, divideNumbers],
});

const structuredOutputSchema = z.object({
  result: z.number(),
  operation: z.literal('addition'),
});

const structuredOutputAgent = new Agent({
  name: 'OpenRouter structured-output test',
  instructions: 'Return the answer using the supplied structured output schema.',
  model: new OpenAIChatCompletionsModel(client, modelId),
  outputType: structuredOutputSchema,
});

async function main() {
  setTracingDisabled(true);

  await testToolSelection(
    'Use the appropriate tool to calculate 53 + 23. Respond with the result only.',
    'add_numbers',
    76,
  );
  await testToolSelection(
    'Use the appropriate tool to calculate 53 - 23. Respond with the result only.',
    'subtract_numbers',
    30,
  );
  await testToolSelection(
    'Use the appropriate tool to calculate 84 / 7. Respond with the result only.',
    'divide_numbers',
    12,
  );

  const structuredResult = await run(
    structuredOutputAgent,
    'Calculate 53 + 23. Return the numeric result and set operation to addition.',
  );
  const output = structuredResult.finalOutput;

  if (output?.result !== 76 || output.operation !== 'addition') {
    throw new Error(`Unexpected structured output: ${JSON.stringify(output)}`);
  }

  console.log('Structured output succeeded:', output);
}

async function testToolSelection(
  input: string,
  expectedTool: string,
  expectedResult: number,
) {
  const toolCallCountBeforeRun = toolCalls.length;
  const result = await run(agent, input);
  const callsForRun = toolCalls.slice(toolCallCountBeforeRun);

  if (callsForRun.length !== 1 || callsForRun[0] !== expectedTool) {
    throw new Error(
      `Expected ${expectedTool} to be called once; observed: ${callsForRun.join(', ') || 'no tool calls'}.`,
    );
  }

  if (Number(result.finalOutput) !== expectedResult) {
    throw new Error(
      `Expected response ${expectedResult}; got: ${result.finalOutput}.`,
    );
  }

  console.log(
    `Tool selection succeeded: ${expectedTool} returned ${expectedResult}.`,
  );
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
