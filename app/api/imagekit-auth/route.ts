import { getUploadAuthParams } from "@imagekit/next/server";

export async function GET() {
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  const publicKey = process.env.IMAGEKIT_PUBLIC_KEY;

  if (!privateKey || !publicKey) {
    return Response.json(
      { error: "ImageKit upload credentials are not configured." },
      { status: 500 },
    );
  }

  const auth = getUploadAuthParams({ privateKey, publicKey });

  return Response.json(
    { ...auth, publicKey },
    { headers: { "Cache-Control": "no-store" } },
  );
}
