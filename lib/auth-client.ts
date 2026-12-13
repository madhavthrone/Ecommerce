"use client";

import { emailOTPClient } from "better-auth/client/plugins";
import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [
    emailOTPClient(),
    inferAdditionalFields({
      user: {
        role: { type: "string", required: true, input: false, returned: true },
        isDisabled: { type: "boolean", required: true, input: false, returned: true },
        isDeleted: { type: "boolean", required: true, input: false, returned: true },
      },
    }),
  ],
});
