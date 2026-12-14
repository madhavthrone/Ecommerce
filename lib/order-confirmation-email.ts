import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { after } from "next/server";
import {
  hasAnyEmailDeliveryConfiguration,
  hasEmailDeliveryConfiguration,
  sendEmail,
} from "@/lib/email-delivery";
import { getSiteOrigin } from "@/lib/site-url";
import {
  createOrderConfirmationEmailMessage,
  type OrderConfirmationEmailData,
} from "@/lib/order-confirmation-email-template";

export async function deliverOrderConfirmationEmail(
  email: string,
  order: OrderConfirmationEmailData,
): Promise<void> {
  const message = createOrderConfirmationEmailMessage(order, getSiteOrigin());
  if (
    process.env.NODE_ENV !== "production" &&
    !hasEmailDeliveryConfiguration()
  ) {
    if (hasAnyEmailDeliveryConfiguration()) {
      console.warn(
        "SMTP is partially configured; capturing the order email locally until SMTP_USER and SMTP_PASSWORD are set.",
      );
    }

    const directory = path.join(process.cwd(), ".local-mail");
    const identifier = randomUUID();
    await mkdir(directory, { recursive: true });
    await writeFile(
      path.join(directory, `${identifier}-order-confirmation.html`),
      message.html,
      { encoding: "utf8", flag: "wx" },
    );
    await writeFile(
      path.join(directory, `${identifier}-order-confirmation.txt`),
      message.text,
      { encoding: "utf8", flag: "wx" },
    );
    console.info("Local order confirmation email captured.", {
      orderReference: order.publicReference,
    });
    return;
  }

  await sendEmail({
    to: email,
    ...message,
  });
}

export function scheduleOrderConfirmationEmail(
  email: string,
  order: OrderConfirmationEmailData,
) {
  after(async () => {
    try {
      await deliverOrderConfirmationEmail(email, order);
    } catch (error) {
      const errorCode =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        typeof error.code === "string" &&
        /^[A-Z0-9_]+$/.test(error.code)
          ? error.code
          : "UNKNOWN";
      console.error("Order confirmation email delivery failed.", {
        orderReference: order.publicReference,
        errorCode,
      });
    }
  });
}
