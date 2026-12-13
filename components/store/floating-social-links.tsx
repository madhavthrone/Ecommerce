"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { whatsappChatUrl } from "@/lib/store-social-links";

export function FloatingSocialLinks() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin") || !whatsappChatUrl) return null;

  return (
    <nav aria-label="WhatsApp contact" className="floating-social-links">
      <a
        aria-label="Chat with us on WhatsApp"
        className="floating-social-links__button"
        href={whatsappChatUrl}
        rel="noreferrer"
        target="_blank"
        title="Chat with us on WhatsApp"
      >
        <Image
          alt=""
          aria-hidden="true"
          height={42}
          src="/social/whatsapp.png"
          width={42}
        />
      </a>
    </nav>
  );
}
