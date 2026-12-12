const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_PIXELS = 40_000_000;

type ImageOptions = Readonly<{
  maxBytes: number;
  maxDimension: number;
  square?: boolean;
  quality?: number;
}>;

async function prepareImageCanvas(file: File, options: ImageOptions): Promise<HTMLCanvasElement> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) throw new Error("Choose a JPEG, PNG, or WebP image.");
  if (file.size > options.maxBytes) throw new Error(`Choose an image smaller than ${Math.max(1, Math.floor(options.maxBytes / 1024 / 1024))} MB.`);

  const sourceUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = sourceUrl;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > MAX_IMAGE_PIXELS) {
      throw new Error("Choose an image with smaller dimensions.");
    }

    const sourceSize = options.square ? Math.min(image.naturalWidth, image.naturalHeight) : null;
    const sourceWidth = sourceSize ?? image.naturalWidth;
    const sourceHeight = sourceSize ?? image.naturalHeight;
    const scale = Math.min(1, options.maxDimension / Math.max(sourceWidth, sourceHeight));
    const targetWidth = options.square ? options.maxDimension : Math.max(1, Math.round(sourceWidth * scale));
    const targetHeight = options.square ? options.maxDimension : Math.max(1, Math.round(sourceHeight * scale));
    const sourceX = options.square ? (image.naturalWidth - sourceWidth) / 2 : 0;
    const sourceY = options.square ? (image.naturalHeight - sourceHeight) / 2 : 0;
    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This image could not be prepared.");
    context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, targetWidth, targetHeight);
    return canvas;
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

export async function prepareImageFile(file: File, options: ImageOptions): Promise<string> {
  const canvas = await prepareImageCanvas(file, options);
  return canvas.toDataURL("image/jpeg", options.quality ?? 0.82);
}

export async function prepareImageBlob(file: File, options: ImageOptions): Promise<Blob> {
  const canvas = await prepareImageCanvas(file, options);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("This image could not be prepared.")),
      "image/jpeg",
      options.quality ?? 0.82,
    );
  });
}
