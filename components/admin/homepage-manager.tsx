"use client";

import Image from "next/image";
import { useState, type ChangeEvent } from "react";
import {
  getAdminApiErrorDetails,
  uploadAdminImage,
  validateImageFiles,
} from "@/components/admin/admin-client";
import {
  homepageCarouselUpdateSchema,
  type HomepageCarouselSlide,
} from "@/lib/homepage-content-schema";
import { fetchWithTimeout } from "@/lib/fetch-client";

type SlideDraft = HomepageCarouselSlide & { draftKey: string };

const MAX_CAROUSEL_SLIDES = 8;

export function HomepageManager({
  initialSlides,
}: {
  initialSlides: HomepageCarouselSlide[];
}) {
  const [slides, setSlides] = useState<SlideDraft[]>(
    initialSlides.map((slide) => ({ ...slide, draftKey: slide.id })),
  );
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function uploadCarouselImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length) return;

    const remainingSlots = MAX_CAROUSEL_SLIDES - slides.length;
    const validationError = validateImageFiles(files, remainingSlots);
    if (validationError) {
      setError(validationError);
      return;
    }

    setUploading(true);
    setError("");
    setNotice("");
    const uploadedSlides: SlideDraft[] = [];
    try {
      for (const file of files) {
        const uploaded = await uploadAdminImage(file);
        uploadedSlides.push({
          id: uploaded.url,
          draftKey: crypto.randomUUID(),
          imageUrl: uploaded.url,
          altText: "",
          position: slides.length + uploadedSlides.length,
          isActive: true,
        });
      }
      setSlides((current) => [...current, ...uploadedSlides]);
      setNotice("Carousel images uploaded. Add image descriptions, then save the homepage.");
    } catch (reason) {
      if (uploadedSlides.length) {
        setSlides((current) => [
          ...current,
          ...uploadedSlides.map((slide, index) => ({
            ...slide,
            position: current.length + index,
          })),
        ]);
      }
      setError(
        reason instanceof Error ? reason.message : "Could not upload carousel images.",
      );
    } finally {
      setUploading(false);
    }
  }

  function updateSlide(index: number, update: Partial<SlideDraft>) {
    setSlides((current) =>
      current.map((slide, slideIndex) =>
        slideIndex === index ? { ...slide, ...update } : slide,
      ),
    );
  }

  function moveSlide(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= slides.length) return;
    setSlides((current) => {
      const next = [...current];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next.map((slide, position) => ({ ...slide, position }));
    });
  }

  async function saveHomepage() {
    if (saving || uploading) return;
    const content = {
      slides: slides.map(({ imageUrl, altText, isActive }) => ({
        imageUrl,
        altText,
        isActive,
      })),
    };
    const validation = homepageCarouselUpdateSchema.safeParse(content);
    if (!validation.success) {
      setError(
        Array.from(new Set(validation.error.issues.map((issue) => issue.message)))
          .join(" "),
      );
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetchWithTimeout("/api/admin/homepage", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(content),
      });
      if (!response.ok) {
        const details = await getAdminApiErrorDetails(
          response,
          "Could not save homepage content.",
        );
        throw new Error(
          details.fieldErrors
            ? `${details.message} ${Object.values(details.fieldErrors).flat().join(" ")}`
            : details.message,
        );
      }
      setNotice("Homepage content saved.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not save homepage content.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-page homepage-content-manager">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Store content</p>
          <h1>Homepage content</h1>
          <p>Manage the image-only carousel shown on the home page.</p>
        </div>
      </header>

      {error ? <p className="account-message" role="alert">{error}</p> : null}
      {notice ? <p className="admin-help" role="status">{notice}</p> : null}

      <section aria-labelledby="homepage-carousel-title" className="admin-panel">
        <div className="homepage-content-heading">
          <div>
            <p className="section-kicker">Image-only banner</p>
            <h2 id="homepage-carousel-title">Homepage carousel</h2>
            <p>
              Add up to {MAX_CAROUSEL_SLIDES} images. Reorder them with the
              controls; the home page displays images without text overlays.
            </p>
          </div>
          <label className="admin-secondary-action homepage-upload-action">
            {uploading ? "Uploading…" : "Add images"}
            <input
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              disabled={uploading || slides.length >= MAX_CAROUSEL_SLIDES}
              multiple
              onChange={(event) => void uploadCarouselImages(event)}
              type="file"
            />
          </label>
        </div>

        {slides.length ? (
          <ol className="homepage-slide-list">
            {slides.map((slide, index) => (
              <li className="homepage-slide" key={slide.draftKey}>
                <div className="homepage-slide__preview">
                  <Image
                    alt=""
                    fill
                    sizes="(max-width: 700px) 100vw, 320px"
                    src={slide.imageUrl}
                    unoptimized
                  />
                </div>
                <div className="homepage-slide__fields">
                  <label className="account-field">
                    <span>Image description (alt text) — required</span>
                    <input
                      className="account-input"
                      maxLength={200}
                      onChange={(event) =>
                        updateSlide(index, { altText: event.currentTarget.value })
                      }
                      required
                      value={slide.altText}
                    />
                  </label>
                  <label className="store-setting-switch homepage-slide__active">
                    <span>{slide.isActive ? "Visible" : "Hidden"}</span>
                    <input
                      aria-label={`Show carousel image ${index + 1}`}
                      checked={slide.isActive}
                      onChange={(event) =>
                        updateSlide(index, { isActive: event.currentTarget.checked })
                      }
                      role="switch"
                      type="checkbox"
                    />
                  </label>
                  <div className="homepage-slide__actions">
                    <button
                      aria-label={`Move image ${index + 1} up`}
                      className="admin-secondary-action"
                      disabled={index === 0 || uploading}
                      onClick={() => moveSlide(index, -1)}
                      type="button"
                    >
                      Move up
                    </button>
                    <button
                      aria-label={`Move image ${index + 1} down`}
                      className="admin-secondary-action"
                      disabled={index === slides.length - 1 || uploading}
                      onClick={() => moveSlide(index, 1)}
                      type="button"
                    >
                      Move down
                    </button>
                    <button
                      className="admin-danger-action"
                      disabled={uploading}
                      onClick={() =>
                        setSlides((current) =>
                          current
                            .filter((_, slideIndex) => slideIndex !== index)
                            .map((item, position) => ({ ...item, position })),
                        )
                      }
                      type="button"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="admin-help">No carousel images yet. Add an image to begin.</p>
        )}
      </section>

      <div className="homepage-save-row">
        <p className="admin-help">
          Changes appear on the home page after saving. Uploads are local-only
          until permanent image storage is configured.
        </p>
        <button
          className="admin-primary-action"
          disabled={saving || uploading}
          onClick={() => void saveHomepage()}
          type="button"
        >
          {saving ? "Saving homepage…" : "Save homepage"}
        </button>
      </div>
    </div>
  );
}
