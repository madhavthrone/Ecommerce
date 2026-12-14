"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  getAdminApiErrorDetails,
  uploadAdminImage,
  validateImageFiles,
} from "@/components/admin/admin-client";
import { fetchWithTimeout } from "@/lib/fetch-client";

export function CategoryCreateForm() {
  const router = useRouter();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  useEffect(() => {
    if ((!isDirty && !imageFile) || saving) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [imageFile, isDirty, saving]);

  async function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    if (!name) {
      setFieldErrors({ name: "Enter a category name." });
      setError("Check the highlighted fields.");
      return;
    }

    if (!imageFile) {
      setError("Choose a category image to continue.");
      return;
    }
    const validationError = validateImageFiles([imageFile], 1);
    if (validationError) {
      setError(validationError);
      return;
    }

    submittingRef.current = true;
    setSaving(true);
    setFieldErrors({});
    setError("");
    try {
      const { url } = await uploadAdminImage(imageFile);
      const response = await fetchWithTimeout("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: String(formData.get("description") ?? ""),
          imageUrl: url,
          showOnHome: formData.get("showOnHome") === "on",
        }),
      });
      if (!response.ok) {
        const details = await getAdminApiErrorDetails(
          response,
          "Could not create category.",
        );
        if (details.fieldErrors) setFieldErrors(details.fieldErrors);
        throw new Error(details.message);
      }
      setIsDirty(false);
      router.push("/admin/categories");
      router.refresh();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not create category.",
      );
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Catalogue organization</p>
          <h1>New category</h1>
          <p>
            Each product belongs to one category. Subcategories are not used.
          </p>
        </div>
        <Link className="admin-secondary-action" href="/admin/categories">
          All categories
        </Link>
      </header>
      <section className="admin-panel admin-form-panel">
        <form
          className="admin-form admin-form-narrow"
          noValidate
          onChange={() => setIsDirty(true)}
          onSubmit={createCategory}
        >
          {error ? (
            <div className="admin-form-error-summary" role="alert">
              <strong>We couldn’t save this category.</strong>
              <p>{error}</p>
            </div>
          ) : null}
          <label className="account-field">
            <span>Category name</span>
            <input
              aria-invalid={Boolean(fieldErrors.name)}
              autoComplete="off"
              className="account-input"
              maxLength={100}
              name="name"
              required
            />
            {fieldErrors.name ? (
              <span className="field-error" role="alert">
                {fieldErrors.name}
              </span>
            ) : null}
          </label>
          <label className="account-field">
            <span>Description</span>
            <textarea
              className="account-input admin-textarea"
              maxLength={1000}
              name="description"
              rows={3}
            />
          </label>
          <div className="admin-checks admin-checks--category-home">
            <label>
              <input name="showOnHome" type="checkbox" />
              Show on homepage
            </label>
          </div>
          <div className="account-field">
            <span>Category image</span>
            {fieldErrors.imageUrl ? (
              <span className="field-error" role="alert">
                {fieldErrors.imageUrl}
              </span>
            ) : null}
            <span
              className={`admin-image-picker${imageFile ? " has-image" : ""}${fieldErrors.imageUrl ? " is-invalid" : ""}`}
            >
              <input
                accept="image/jpeg,image/png,image/webp"
                aria-label="Choose a category image"
                className="admin-image-picker__input"
                disabled={saving}
                onChange={(event) => {
                  setError("");
                  setFieldErrors((current) => {
                    const next = { ...current };
                    delete next.imageUrl;
                    return next;
                  });
                  const file = event.currentTarget.files?.[0] ?? null;
                  if (imagePreview) URL.revokeObjectURL(imagePreview);
                  setImageFile(file);
                  setImagePreview(file ? URL.createObjectURL(file) : "");
                  setIsDirty(true);
                  event.currentTarget.value = "";
                }}
                required
                type="file"
              />
              <span aria-hidden="true" className="admin-image-picker__icon">
                +
              </span>
              <span className="admin-image-picker__copy">
                <strong>{imageFile ? "Replace image" : "Choose image"}</strong>
                <span>JPEG, PNG or WebP · max 5 MB</span>
              </span>
            </span>
          </div>
          <p className="admin-help">
            Images display in full-bleed 1:1 square frames; non-square images
            are cropped to fill.
          </p>
          {imageFile && imagePreview ? (
            <div className="admin-category-image-selection">
              <div className="admin-category-image-selection__preview">
                <Image
                  alt="Category image preview"
                  fill
                  sizes="160px"
                  src={imagePreview}
                  unoptimized
                />
                <button
                  aria-label="Remove category image"
                  className="admin-image-remove"
                  disabled={saving}
                  onClick={() => {
                    URL.revokeObjectURL(imagePreview);
                    setImagePreview("");
                    setImageFile(null);
                    setIsDirty(true);
                  }}
                  type="button"
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>
              <span className="admin-image-name" title={imageFile.name}>
                {imageFile.name}
              </span>
            </div>
          ) : null}
          <button className="admin-primary-action" disabled={saving}>
            {saving ? "Uploading and saving…" : "Create category"}
          </button>
        </form>
      </section>
    </div>
  );
}
