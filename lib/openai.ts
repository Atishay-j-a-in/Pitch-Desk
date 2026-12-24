import "server-only";
import OpenAI from "openai";
import { uploadImage } from "./imagekit";

const IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
const TITLE_SLIDE_IMAGE_SIZE = 1024;
const CONTENT_SLIDE_IMAGE_SIZE = 512;

let openai: OpenAI | null = null;

export function getOpenAIClient(): OpenAI {
  if (!openai) {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      throw new Error("OPENROUTER_API_KEY is not set in the environment variables.");
    }
    openai = new OpenAI({
      apiKey: apiKey,
      baseURL: process.env.BASE_URL || "https://openrouter.ai/api/v1",
    });
  }
  return openai;
}

export async function generateImage(
  prompt: string,
  isTitleSlide: boolean,
): Promise<File> {
  const normalizedPrompt = prompt?.trim() || "";


  if ( normalizedPrompt.length > 2048) {
    throw new Error("Enter a prompt up to 2048 characters.");
  }

  const accountId = process.env.CLOUDFLARE_ACC_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) {
    throw new Error(
      "Cloudflare is not configured. Set CLOUDFLARE_ACC_ID and CLOUDFLARE_API_TOKEN in .env.",
    );
  }

  const imageSize = isTitleSlide
    ? TITLE_SLIDE_IMAGE_SIZE
    : CONTENT_SLIDE_IMAGE_SIZE;
  const formData = new FormData();
  formData.set("prompt", normalizedPrompt);
  formData.set("width", String(imageSize));
  formData.set("height", String(imageSize));

  let cloudflareResponse: Response;
  try {
    cloudflareResponse = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${IMAGE_MODEL}`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${apiToken}` },
        body: formData,
      },
    );
  } catch (error) {
    throw new Error("Could not reach Cloudflare to generate the image.", {
      cause: error,
    });
  }

  let payload: unknown;
  try {
    payload = await cloudflareResponse.json();
  } catch (error) {
    throw new Error("Cloudflare returned an unreadable response.", {
      cause: error,
    });
  }

  if (!isRecord(payload)) {
    throw new Error("Cloudflare returned an invalid response.");
  }

  if (!cloudflareResponse.ok || payload.success === false) {
    const errors = Array.isArray(payload.errors)
      ? payload.errors
          .filter(isRecord)
          .map((item) => item.message)
          .filter((message): message is string => typeof message === "string")
          .join(" ")
      : "";

    throw new Error(
      errors ||
        `Cloudflare could not generate the image (HTTP ${cloudflareResponse.status}).`,
    );
  }

  if (!isRecord(payload.result) || typeof payload.result.image !== "string") {
    throw new Error("Cloudflare did not return an image.");
  }

  const imageBytes = Buffer.from(payload.result.image, "base64");
  const imageType = getImageType(imageBytes);
  if (!imageType) {
    throw new Error("Cloudflare returned image data in an unsupported format.");
  }

  return new File([Uint8Array.from(imageBytes)], `generated-image.${imageType.extension}`, {
    type: imageType.mimeType,
  });
}

export async function generateAndUploadImage(
  prompt: string,
  isTitleSlide: boolean,
): Promise<string> {

  const image = await generateImage(prompt, isTitleSlide);
  return uploadImage(image);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getImageType(
  bytes: Uint8Array,
): { extension: string; mimeType: string } | undefined {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { extension: "png", mimeType: "image/png" };
  }

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { extension: "jpg", mimeType: "image/jpeg" };
  }

  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return { extension: "webp", mimeType: "image/webp" };
  }
}
