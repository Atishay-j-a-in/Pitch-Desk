import Image from "next/image";

const passthroughLoader = ({ src }: { src: string }) => src;

export function SlideImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      width={1024}
      height={1024}
      unoptimized
      loader={passthroughLoader}
      className={className}
    />
  );
}
