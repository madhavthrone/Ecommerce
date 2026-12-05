"use client";

import Link from "next/link";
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
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const submittingRef = useRef(false);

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
      setError(reason instanceof Error ? reason.message : "Could not create category.");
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
          <p>Each product belongs to one category. Subcategories are not used.</p>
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
              <span className="field-error" role="alert">{fieldErrors.name}</span>
            ) : null}
          </label>
          <label className="account-field">
            <span>Description</span>
            <textarea className="account-input admin-textarea" maxLength={1000} name="description" rows={3} />
          </label>
          <label className="account-field">
            <span>Square category image (JPEG, PNG or WebP, max 5 MB)</span>
            <input
              accept="image/jpeg,image/png,image/webp"
              className="account-input admin-file-input"
              onChange={(event) => {
                setError("");
                setImageFile(event.currentTarget.files?.[0] ?? null);
                setIsDirty(true);
              }}
              required
              type="file"
            />
          </label>
          <p className="admin-help">
            Use a 1:1 image. The storefront displays it square and crops it to fill.
          </p>
          {imageFile ? (
            <p className="text-sm text-store-muted">Selected: {imageFile.name}</p>
          ) : null}
          {error ? <p className="account-message" role="alert">{error}</p> : null}
          <button className="admin-primary-action" disabled={saving}>
            {saving ? "Uploading and saving…" : "Create category"}
          </button>
        </form>
      </section>
    </div>
  );
}
