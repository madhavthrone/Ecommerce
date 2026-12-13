import Image from "next/image";

export function BrandLogo({
  alt,
  className,
}: {
  alt: string;
  className?: string;
}) {
  return (
    <Image
      alt={alt}
      className={className}
      height={120}
      src="/brand/tulsimalas-logo.svg"
      width={480}
    />
  );
}
