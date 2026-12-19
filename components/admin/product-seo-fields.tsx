"use client";

import { useState } from "react";
import { createProductSlug } from "@/lib/slug";

export function ProductSeoFields({
  productName,
  initialSlug,
  initialMetaTitle,
  initialMetaDescription,
  fallbackDescription,
  errors = {},
}: {
  productName: string;
  initialSlug?: string;
  initialMetaTitle?: string;
  initialMetaDescription?: string;
  fallbackDescription?: string;
  errors?: Record<string, string>;
}) {
  const [slugOverride, setSlugOverride] = useState<string>();
  const [titleOverride, setTitleOverride] = useState<string>();
  const [description, setDescription] = useState(initialMetaDescription ?? "");
  const slug = slugOverride ?? (initialSlug || createProductSlug(productName));
  const title = titleOverride ?? (initialMetaTitle || productName.slice(0, 60));

  return (
    <fieldset className="account-field">
      <legend>Search appearance</legend>
      <p className="admin-help">
        Set the permalink, search title, and snippet. The SKU stays a separate
        unique identifier.
      </p>
      <label className="account-field">
        <span>Permalink</span>
        <input name="permalinkCustomized" type="hidden" value={String(slugOverride !== undefined)} />
        <div className="admin-form-pair">
          <span className="admin-help">/product/</span>
          <input
            aria-invalid={Boolean(errors.slug)}
            className="account-input"
            maxLength={100}
            name="slug"
            onChange={(event) => {
              setSlugOverride(event.currentTarget.value);
            }}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            required
            value={slug}
          />
        </div>
        {errors.slug ? <span className="field-error" role="alert">{errors.slug}</span> : null}
      </label>
      <label className="account-field">
        <span>SEO title <small>{title.length}/60</small></span>
        <input
          aria-invalid={Boolean(errors.metaTitle)}
          className="account-input"
          maxLength={60}
          name="metaTitle"
          onChange={(event) => {
            setTitleOverride(event.currentTarget.value);
          }}
          value={title}
        />
        {errors.metaTitle ? <span className="field-error" role="alert">{errors.metaTitle}</span> : null}
      </label>
      <label className="account-field">
        <span>Snippet description <small>{description.length}/160</small></span>
        <textarea
          aria-invalid={Boolean(errors.metaDescription)}
          className="account-input min-h-20"
          maxLength={160}
          name="metaDescription"
          onChange={(event) => setDescription(event.currentTarget.value)}
          rows={3}
          value={description}
        />
        {errors.metaDescription ? <span className="field-error" role="alert">{errors.metaDescription}</span> : null}
      </label>
      <div aria-label="Search snippet preview" className="rounded border border-store-line bg-white p-4">
        <p className="text-sm font-medium text-blue-800">{title || productName}</p>
        <p className="mt-1 text-xs text-store-muted">/product/{slug}</p>
        <p className="mt-2 text-sm text-store-muted">{(description || fallbackDescription || "Add a snippet description to preview how this product may appear in search results.").slice(0, 160)}</p>
      </div>
    </fieldset>
  );
}
