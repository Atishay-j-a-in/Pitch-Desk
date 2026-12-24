import "server-only";

export async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Only image files can be uploaded.");
  }

  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey) {
    throw new Error("IMAGEKIT_PRIVATE_KEY is not set in the environment.");
  }

  const formData = new FormData();
  formData.set("file", file, file.name);
  formData.set("fileName", file.name);
  formData.set("useUniqueFileName", "true");

  let response: Response;
  try {
    response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}`,
      },
      body: formData,
    });
  } catch (error) {
    throw new Error("Could not reach ImageKit to upload the image.", {
      cause: error,
    });
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch (error) {
    throw new Error("ImageKit returned an unreadable upload response.", {
      cause: error,
    });
  }

  if (!isRecord(result)) {
    throw new Error("ImageKit returned an invalid upload response.");
  }

  if (!response.ok) {
    const message =
      typeof result.message === "string"
        ? result.message
        : `ImageKit upload failed (HTTP ${response.status}).`;
    throw new Error(message);
  }

  if (typeof result.url !== "string" || result.url.length === 0) {
    throw new Error("ImageKit completed the upload without returning a file URL.");
  }

  return result.url;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
