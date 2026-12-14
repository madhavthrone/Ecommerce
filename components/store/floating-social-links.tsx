"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { whatsappChatUrl } from "@/lib/store-social-links";

export function FloatingSocialLinks() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;

  const icon = (
    <Image
      alt=""
      aria-hidden="true"
      height={42}
      src="/social/whatsapp.png"
      width={42}
    />
  );

  return (
    <nav aria-label="WhatsApp contact" className="floating-social-links">
      {whatsappChatUrl ? (
        <a
          aria-label="Chat with us on WhatsApp"
          className="floating-social-links__button"
          href={whatsappChatUrl}
          rel="noreferrer"
          target="_blank"
          title="Chat with us on WhatsApp"
        >
          {icon}
        </a>
      ) : (
        <button
          aria-label="WhatsApp contact is not configured"
          className="floating-social-links__button"
          disabled
          title="WhatsApp contact is not configured"
          type="button"
        >
          {icon}
        </button>
      )}
    </nav>
  );
}
