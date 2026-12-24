"use client";

import { upload } from "@imagekit/next";

interface ImageKitUploadAuth {
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
}

export async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Only image files can be uploaded.");
  }

  const authResponse = await fetch("/api/imagekit-auth", {
    cache: "no-store",
  });

  if (!authResponse.ok) {
    throw new Error(`Could not authorize the image upload (${authResponse.status}).`);
  }

  const auth: ImageKitUploadAuth = await authResponse.json();
  const uploadedFile = await upload({
    file,
    fileName: file.name,
    useUniqueFileName: true,
    ...auth,
  });

  if (!uploadedFile.url) {
    throw new Error("ImageKit completed the upload without returning a file URL.");
  }

  return uploadedFile.url;
}
