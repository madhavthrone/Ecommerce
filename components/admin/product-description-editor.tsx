"use client";

import { useState } from "react";
import { ProductDescription } from "@/components/store/product-description";

export function ProductDescriptionEditor({
  initialValue = "",
  disabled = false,
  error,
}: {
  initialValue?: string;
  disabled?: boolean;
  error?: string;
}) {
  const [value, setValue] = useState(initialValue);
  const [isPreview, setIsPreview] = useState(false);

  return (
    <div className="admin-description-editor">
      <div className="admin-description-editor__toolbar">
        <span className="field-hint">
          Basic Markdown: **bold**, *italic*, headings, lists, and links.
        </span>
        <div
          aria-label="Description editor mode"
          className="admin-description-editor__toggle"
          role="group"
        >
          <button
            aria-pressed={!isPreview}
            className={!isPreview ? "is-active" : ""}
            disabled={disabled}
            onClick={() => setIsPreview(false)}
            type="button"
          >
            Write
          </button>
          <button
            aria-pressed={isPreview}
            className={isPreview ? "is-active" : ""}
            disabled={disabled}
            onClick={() => setIsPreview(true)}
            type="button"
          >
            Preview
          </button>
        </div>
      </div>
      {error ? (
        <span className="field-error" id="product-description-error" role="alert">
          {error}
        </span>
      ) : null}
      <textarea
        aria-label="Product description"
        aria-describedby={error ? "product-description-error" : undefined}
        aria-invalid={Boolean(error)}
        className="account-input admin-textarea"
        disabled={disabled}
        maxLength={10000}
        name="description"
        onChange={(event) => setValue(event.currentTarget.value)}
        rows={4}
        style={{ display: isPreview ? "none" : undefined }}
        value={value}
      />
      {isPreview ? (
        <div
          aria-label="Rendered description preview"
          className="admin-description-editor__preview"
          role="region"
        >
          {value.trim() ? (
            <ProductDescription text={value} />
          ) : (
            <p className="field-hint">Nothing to preview yet.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
