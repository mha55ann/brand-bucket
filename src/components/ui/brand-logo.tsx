import Image from "next/image";

export function BrandLogo({ size, className = "", alt = "", priority = false }: {
  size: number;
  className?: string;
  alt?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src="/brand-bucket-logo-circle.webp"
      alt={alt}
      width={size}
      height={size}
      priority={priority}
      className={`shrink-0 rounded-full object-contain ${className}`}
    />
  );
}
