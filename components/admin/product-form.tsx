"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  getAdminApiErrorDetails,
  uploadAdminImage,
  validateImageFiles,
} from "@/components/admin/admin-client";
import { ProductDescriptionEditor } from "@/components/admin/product-description-editor";
import { ProductTagsField } from "@/components/admin/product-tags-field";
import { StatusPanel } from "@/components/store/status-panel";
import { fetchWithTimeout } from "@/lib/fetch-client";

type Category = { id: string; name: string };
type SelectedImage = { file: File; previewUrl: string };
const MAX_PRODUCT_IMAGES = 8;

export function ProductForm({ categories }: { categories: Category[] }) {
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const previewUrls = useRef(new Set<string>());
  const draggedImageIndex = useRef<number | null>(null);
  const publishIntent = useRef(false);
  const submittingRef = useRef(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [tagsText, setTagsText] = useState("");
  const [notice, setNotice] = useState("");
  const [progress, setProgress] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(
    () => () => {
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrls.current.clear();
    },
    [],
  );

  useEffect(() => {
    if ((!isDirty && selectedImages.length === 0) || isSaving) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, isSaving, selectedImages.length]);

  function appendSelectedImages(files: File[]) {
    const next = files.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      previewUrls.current.add(previewUrl);
      return { file, previewUrl };
    });
    setSelectedImages((current) => [...current, ...next]);
    setIsDirty(true);
  }

  function clearSelectedImages() {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current.clear();
    setSelectedImages([]);
  }

  function reorderImage(sourceIndex: number, targetIndex: number) {
    setSelectedImages((current) => {
      if (
        sourceIndex === targetIndex ||
        sourceIndex < 0 ||
        targetIndex < 0 ||
        sourceIndex >= current.length ||
        targetIndex >= current.length
      ) {
        return current;
      }
      const next = [...current];
      const [movedImage] = next.splice(sourceIndex, 1);
      next.splice(targetIndex, 0, movedImage);
      return next;
    });
    setIsDirty(true);
  }

  function moveImage(index: number, direction: -1 | 1) {
    reorderImage(index, index + direction);
  }

  function removeImage(index: number) {
    const image = selectedImages[index];
    if (image) {
      URL.revokeObjectURL(image.previewUrl);
      previewUrls.current.delete(image.previewUrl);
    }
    setSelectedImages((current) =>
      current.filter((_, itemIndex) => itemIndex !== index),
    );
    setIsDirty(true);
  }

  async function createProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    const shouldPublish = publishIntent.current;
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get("name") ?? "").trim();
    const sku = String(formData.get("sku") ?? "").trim();
    const categoryId = String(formData.get("categoryId") ?? "").trim();
    const price = Number(formData.get("price"));
    const compareAt = String(formData.get("compareAtPrice") ?? "").trim();
    const compareAtPrice = compareAt ? Number(compareAt) : null;
    const stock = Number(formData.get("stock"));
    const nextFieldErrors: Record<string, string> = {};

    if (!name) nextFieldErrors.name = "Enter a product name.";
    if (!sku || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(sku)) {
      nextFieldErrors.sku =
        "Enter a valid SKU starting with a letter or number.";
    }
    if (!categoryId) nextFieldErrors.categoryId = "Choose a category.";
    if (!Number.isFinite(price) || price <= 0) {
      nextFieldErrors.pricePaise = "Enter a price greater than zero.";
    }
    if (compareAtPrice !== null) {
      if (!Number.isFinite(compareAtPrice) || compareAtPrice <= 0) {
        nextFieldErrors.compareAtPricePaise = "Enter a valid MRP.";
      } else if (Number.isFinite(price) && compareAtPrice < price) {
        nextFieldErrors.compareAtPricePaise =
          "MRP must be greater than or equal to the selling price.";
      }
    }
    if (!Number.isInteger(stock) || stock < 0) {
      nextFieldErrors.stock = "Stock must be a whole number (0 or greater).";
    }

    const imageFiles = selectedImages.map(({ file }) => file);
    const validationError = validateImageFiles(imageFiles, MAX_PRODUCT_IMAGES);
    if (validationError) {
      setFieldErrors(nextFieldErrors);
      setError(validationError);
      return;
    }
    if (imageFiles.length === 0) {
      setFieldErrors(nextFieldErrors);
      setError("Choose at least one product image.");
      return;
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError("Check the highlighted product fields.");
      return;
    }

    submittingRef.current = true;
    setIsSaving(true);
    setFieldErrors({});
    setError("");
    setNotice("");

    try {
      const images = [];
      for (const [index, file] of imageFiles.entries()) {
        setProgress(`Uploading image ${index + 1} of ${imageFiles.length}…`);
        const { url } = await uploadAdminImage(file);
        images.push({
          url,
          altText: String(formData.get("imageAlt") || name),
        });
      }
      setProgress(shouldPublish ? "Publishing product…" : "Saving as draft…");

      const response = await fetchWithTimeout("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          sku,
          description: String(formData.get("description") ?? ""),
          tags: String(formData.get("tags") ?? ""),
          pricePaise: Math.round(price * 100),
          compareAtPricePaise:
            compareAtPrice !== null ? Math.round(compareAtPrice * 100) : null,
          stock,
          categoryId,
          images,
          featured: formData.get("featured") === "on",
          isActive: shouldPublish,
        }),
      });

      if (!response.ok) {
        const details = await getAdminApiErrorDetails(
          response,
          "Could not create product.",
        );
        if (details.fieldErrors) setFieldErrors(details.fieldErrors);
        throw new Error(details.message);
      }
      form.reset();
      clearSelectedImages();
      setTagsText("");
      setIsDirty(false);
      setNotice(
        shouldPublish
          ? "Product published and added to the product list."
          : "Product saved as a draft.",
      );
      publishIntent.current = false;
      setIsPublishing(false);
      setProgress("");
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not create product.",
      );
    } finally {
      submittingRef.current = false;
      setIsSaving(false);
      setProgress("");
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Catalogue</p>
          <h1>Add a product</h1>
          <p>
            Create a product, upload its gallery, and keep it as a draft or
            publish it.
          </p>
        </div>
        <Link className="admin-secondary-action" href="/admin/products">
          View products
        </Link>
      </header>

      {categories.length === 0 ? (
        <section className="admin-notice">
          <StatusPanel
            action={{ href: "/admin/categories/new", label: "Create category" }}
            className="status-panel--compact"
            description="Every product needs an active category. Add one before creating a product."
            kicker="Catalogue setup"
            title="Add a category first"
          />
        </section>
      ) : (
        <section className="admin-panel admin-form-panel">
          <form
            className="admin-form admin-product-form"
            noValidate
            onChange={() => setIsDirty(true)}
            onSubmit={createProduct}
          >
            <label className="account-field">
              <span>Product name</span>
              <input
                aria-invalid={Boolean(fieldErrors.name)}
                className="account-input"
                maxLength={160}
                name="name"
                required
              />
              {fieldErrors.name ? (
                <span className="field-error" role="alert">{fieldErrors.name}</span>
              ) : null}
            </label>
            <label className="account-field">
              <span>Category</span>
              <select
                aria-invalid={Boolean(fieldErrors.categoryId)}
                className="account-input"
                name="categoryId"
                required
              >
                <option value="">Choose a category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
              {fieldErrors.categoryId ? (
                <span className="field-error" role="alert">{fieldErrors.categoryId}</span>
              ) : null}
            </label>
            <div className="admin-form-pair">
              <label className="account-field">
                <span>Price (₹)</span>
                <input
                  aria-invalid={Boolean(fieldErrors.pricePaise)}
                  className="account-input"
                  min="0.01"
                  name="price"
                  required
                  step="0.01"
                  type="number"
                />
                {fieldErrors.pricePaise ? (
                  <span className="field-error" role="alert">{fieldErrors.pricePaise}</span>
                ) : null}
              </label>
              <label className="account-field">
                <span>MRP (₹, optional)</span>
                <input
                  aria-invalid={Boolean(fieldErrors.compareAtPricePaise)}
                  className="account-input"
                  min="0.01"
                  name="compareAtPrice"
                  step="0.01"
                  type="number"
                />
                {fieldErrors.compareAtPricePaise ? (
                  <span className="field-error" role="alert">
                    {fieldErrors.compareAtPricePaise}
                  </span>
                ) : null}
              </label>
            </div>
            <div className="admin-form-pair">
              <label className="account-field">
                <span>Stock</span>
                <input
                  aria-invalid={Boolean(fieldErrors.stock)}
                  className="account-input"
                  min="0"
                  name="stock"
                  required
                  type="number"
                  defaultValue="0"
                />
                {fieldErrors.stock ? (
                  <span className="field-error" role="alert">{fieldErrors.stock}</span>
                ) : null}
              </label>
              <label className="account-field">
                <span>Unique SKU</span>
                <input
                  aria-invalid={Boolean(fieldErrors.sku)}
                  autoCapitalize="characters"
                  className="account-input"
                  maxLength={80}
                  name="sku"
                  pattern="[A-Za-z0-9][A-Za-z0-9._-]*"
                  placeholder="e.g. TULSI-MALA-001"
                  required
                />
                {fieldErrors.sku ? (
                  <span className="field-error" role="alert">{fieldErrors.sku}</span>
                ) : null}
              </label>
            </div>
            <div className="account-field">
              <span>Description</span>
              <ProductDescriptionEditor disabled={isSaving} />
            </div>
            <ProductTagsField
              error={fieldErrors.tags}
              onChange={setTagsText}
              value={tagsText}
            />
            <label className="account-field">
              <span>
                Product images (required: 1–8, JPEG, PNG or WebP, max 5 MB each)
              </span>
              <span
                className={`admin-image-picker${isSaving || selectedImages.length >= MAX_PRODUCT_IMAGES ? " is-disabled" : ""}`}
              >
                <input
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Add product images"
                  className="admin-image-picker__input"
                  disabled={
                    isSaving || selectedImages.length >= MAX_PRODUCT_IMAGES
                  }
                  multiple
                  onChange={(event) => {
                    setError("");
                    const files = Array.from(event.currentTarget.files ?? []);
                    event.currentTarget.value = "";
                    const remaining =
                      MAX_PRODUCT_IMAGES - selectedImages.length;
                    const imageError = validateImageFiles(files, remaining);
                    if (imageError) {
                      setError(imageError);
                      return;
                    }
                    appendSelectedImages(files);
                  }}
                  required
                  type="file"
                />
                <span aria-hidden="true" className="admin-image-picker__icon">
                  +
                </span>
                <span className="admin-image-picker__copy">
                  <strong>
                    {selectedImages.length
                      ? "Add more images"
                      : "Choose images"}
                  </strong>
                  <span>
                    {selectedImages.length} selected ·{" "}
                    {MAX_PRODUCT_IMAGES - selectedImages.length} remaining
                  </span>
                </span>
              </span>
            </label>
            <p className="admin-help">
              Images display in full-bleed 1:1 square frames; non-square images
              are cropped to fill.
            </p>
            {selectedImages.length ? (
              <ol
                aria-label="Product image order"
                className="admin-image-selections"
              >
                {selectedImages.map(({ file, previewUrl }, index) => (
                  <li
                    className={`admin-image-selection${dropTargetIndex === index ? " is-drop-target" : ""}`}
                    draggable={!isSaving}
                    key={`${file.name}-${index}`}
                    onDragEnd={() => {
                      draggedImageIndex.current = null;
                      setDropTargetIndex(null);
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      if (draggedImageIndex.current !== index) {
                        setDropTargetIndex(index);
                      }
                    }}
                    onDragStart={(event) => {
                      draggedImageIndex.current = index;
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", String(index));
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      if (draggedImageIndex.current !== null) {
                        reorderImage(draggedImageIndex.current, index);
                      }
                      draggedImageIndex.current = null;
                      setDropTargetIndex(null);
                    }}
                  >
                    <div className="admin-image-selection__preview">
                      <Image
                        alt={`Preview of ${file.name}`}
                        fill
                        sizes="112px"
                        src={previewUrl}
                        unoptimized
                      />
                      <span className="admin-image-order">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <button
                        aria-label={`Remove image ${index + 1}`}
                        className="admin-image-remove"
                        disabled={isSaving}
                        onClick={() => removeImage(index)}
                        type="button"
                      >
                        <span aria-hidden="true">×</span>
                      </button>
                    </div>
                    <span className="admin-image-name" title={file.name}>
                      {file.name}
                    </span>
                    <div className="admin-image-selection__actions">
                      <button
                        aria-label={`Move image ${index + 1} earlier`}
                        disabled={isSaving || index === 0}
                        onClick={() => moveImage(index, -1)}
                        type="button"
                      >
                        ←
                      </button>
                      <button
                        aria-label={`Move image ${index + 1} later`}
                        disabled={
                          isSaving || index === selectedImages.length - 1
                        }
                        onClick={() => moveImage(index, 1)}
                        type="button"
                      >
                        →
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            ) : null}
            <label className="account-field">
              <span>Image description (optional)</span>
              <input
                className="account-input"
                maxLength={300}
                name="imageAlt"
              />
            </label>
            <div className="admin-checks">
              <label>
                <input name="featured" type="checkbox" />
                Featured on home page
              </label>
            </div>
            {error ? (
              <p className="account-message" role="alert">
                {error}
              </p>
            ) : null}
            {notice ? (
              <p className="admin-success" role="status">
                {notice}
              </p>
            ) : null}
            {progress ? (
              <p className="admin-help" role="status">
                {progress}
              </p>
            ) : null}
            <div className="admin-product-form__submit">
              <button
                className="admin-secondary-action"
                disabled={isSaving}
                onClick={() => {
                  publishIntent.current = false;
                  setIsPublishing(false);
                }}
                type="submit"
              >
                {isSaving && !isPublishing ? "Saving draft…" : "Save as draft"}
              </button>
              <button
                className="admin-primary-action"
                disabled={isSaving}
                onClick={() => {
                  publishIntent.current = true;
                  setIsPublishing(true);
                }}
                type="submit"
              >
                {isSaving && isPublishing ? "Publishing…" : "Publish"}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
