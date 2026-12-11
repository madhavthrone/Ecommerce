"use client";

import { parseProductTags } from "@/lib/product-tags";

export function ProductTagsField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const tags = parseProductTags(value);

  return (
    <div className="admin-product-tags-field">
      <label className="account-field">
        <span>Search and SEO tags (optional)</span>
        {error ? <span className="field-error" role="alert">{error}</span> : null}
        <input
          aria-invalid={Boolean(error)}
          className="account-input"
          maxLength={800}
          name="tags"
          onChange={(event) => onChange(event.currentTarget.value)}
          placeholder="e.g. tulsi, hand-knotted, meditation"
          value={value}
        />
      </label>
      <p className="admin-help">
        Separate tags with commas. Use up to 20 tags; they help product search
        and search-engine metadata.
      </p>
      {tags.length ? (
        <ul aria-label="Product tag preview" className="admin-product-tags">
          {tags.map((tag) => (
            <li className="admin-product-tag-pill" key={tag}>
              {tag}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
