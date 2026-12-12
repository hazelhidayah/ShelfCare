import type { CSSProperties, ImgHTMLAttributes } from "react";

type StaticImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  alt: string;
  src: string | { src: string };
  fill?: boolean;
  priority?: boolean;
  unoptimized?: boolean;
};

export default function StaticImage({ alt, src, fill, priority, unoptimized, style, ...props }: StaticImageProps) {
  void unoptimized;
  const resolvedSource = typeof src === "string" ? src : src.src;
  const fillStyle: CSSProperties | undefined = fill
    ? { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", ...style }
    : style;

  // Cloudflare serves original image URLs directly; this is the static-host equivalent of next/image.
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...props} alt={alt} src={resolvedSource} style={fillStyle} loading={priority ? "eager" : props.loading} />;
}
