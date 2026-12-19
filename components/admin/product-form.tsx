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
import { ProductSeoFields } from "@/components/admin/product-seo-fields";
import { ProductSpecificationFields } from "@/components/admin/product-specification-fields";
import { ProductTagsField } from "@/components/admin/product-tags-field";
import { StatusPanel } from "@/components/store/status-panel";
import { fetchWithTimeout } from "@/lib/fetch-client";
import { formatCategoryDisplayName } from "@/lib/store-data";

type Category = { id: string; name: string; isActive: boolean };
type SelectedImage = {
  key: string;
  file?: File;
  previewUrl: string;
  altText?: string;
};
type InitialProduct = {
  copySourceProductId?: string;
  name: string;
  sku: string;
  slug: string;
  description: string;
  shortDescription: string;
  weight: string;
  dimensions: string;
  countryOfOrigin: string;
  hsnCode: string;
  gstRatePercent: number;
  metaTitle: string;
  metaDescription: string;
  tags: string[];
  pricePaise: number;
  compareAtPricePaise: number | null;
  stock: number;
  categoryId: string;
  categoryIds: string[];
  featured: boolean;
  images: { id: string; url: string; altText: string }[];
};
const MAX_PRODUCT_IMAGES = 8;

function getProductErrorLabel(key: string) {
  if (key === "images" || key.startsWith("images.")) return "Product images";
  const labels: Record<string, string> = {
    name: "Product name",
    categoryId: "Category",
    categoryIds: "Categories",
    pricePaise: "Price",
    compareAtPricePaise: "MRP",
    stock: "Stock",
    sku: "Unique SKU",
    slug: "Permalink",
    shortDescription: "Short product description",
    weight: "Weight",
    dimensions: "Dimensions",
    countryOfOrigin: "Country of origin",
    hsnCode: "HSN code",
    gstRatePercent: "GST rate",
    metaTitle: "SEO title",
    metaDescription: "Snippet description",
    description: "Description",
    tags: "Search and SEO tags",
  };
  return labels[key] ?? "Product details";
}

export function ProductForm({
  categories,
  initialProduct,
}: {
  categories: Category[];
  initialProduct?: InitialProduct;
}) {
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>(() =>
    initialProduct?.images.map((image) => ({
      key: image.id,
      previewUrl: image.url,
      altText: image.altText,
    })) ?? [],
  );
  const previewUrls = useRef(new Set<string>());
  const draggedImageIndex = useRef<number | null>(null);
  const publishIntent = useRef(false);
  const submittingRef = useRef(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [tagsText, setTagsText] = useState(
    initialProduct?.tags.join(", ") ?? "",
  );
  const [productName, setProductName] = useState(initialProduct?.name ?? "");
  const [notice, setNotice] = useState("");
  const [progress, setProgress] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const imageError =
    fieldErrors.images ??
    Object.entries(fieldErrors).find(([key]) => key.startsWith("images."))?.[1];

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
      return { key: previewUrl, file, previewUrl };
    });
    setSelectedImages((current) => [...current, ...next]);
    setIsDirty(true);
  }

  function clearSelectedImages() {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current.clear();
    setSelectedImages([]);
    setIsDirty(true);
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
    if (image?.file) {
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
    const categoryIds = formData.getAll("categoryIds").map((value) => String(value));
    const categoryId = categoryIds[0] ?? "";
    const price = Number(formData.get("price"));
    const compareAt = String(formData.get("compareAtPrice") ?? "").trim();
    const compareAtPrice = compareAt ? Number(compareAt) : null;
    const stock = Number(formData.get("stock"));
    const nextFieldErrors: Record<string, string> = {};

    if (!name) nextFieldErrors.name = "Enter a product name.";
    if (!sku || !/^[A-Za-z0-9][A-Za-z0-9._-]*(?:\(\d+\))?$/.test(sku)) {
      nextFieldErrors.sku =
        "Enter a valid SKU; a copy suffix may use parentheses and digits.";
    }
    if (categoryIds.length === 0) nextFieldErrors.categoryIds = "Choose at least one category.";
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

    const imageFiles = selectedImages.flatMap((image) =>
      image.file ? [image.file] : [],
    );
    if (selectedImages.length > MAX_PRODUCT_IMAGES) {
      setFieldErrors({
        ...nextFieldErrors,
        images: `Use no more than ${MAX_PRODUCT_IMAGES} product images.`,
      });
      setError(`Use no more than ${MAX_PRODUCT_IMAGES} product images.`);
      return;
    }
    const validationError = imageFiles.length
      ? validateImageFiles(imageFiles, MAX_PRODUCT_IMAGES)
      : null;
    if (validationError) {
      setFieldErrors({ ...nextFieldErrors, images: validationError });
      setError(validationError);
      return;
    }
    if (selectedImages.length === 0) {
      setFieldErrors({
        ...nextFieldErrors,
        images: "Choose at least one product image.",
      });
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
      const images: { url: string; altText: string }[] = [];
      const imageAlt = String(formData.get("imageAlt") || "").trim();
      for (const [index, image] of selectedImages.entries()) {
        let url = image.previewUrl;
        if (image.file) {
          setProgress(`Uploading image ${index + 1} of ${selectedImages.length}…`);
          url = (await uploadAdminImage(image.file)).url;
        }
        images.push({
          url,
          altText: image.altText ?? (imageAlt || name),
        });
      }
      setProgress(shouldPublish ? "Publishing product…" : "Saving as draft…");

      const response = await fetchWithTimeout("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          sku,
          slug:
            formData.get("permalinkCustomized") === "true"
              ? String(formData.get("slug") ?? "").trim()
              : undefined,
          copySourceProductId: initialProduct?.copySourceProductId,
          description: String(formData.get("description") ?? ""),
          shortDescription: String(formData.get("shortDescription") ?? ""),
          weight: String(formData.get("weight") ?? ""),
          dimensions: String(formData.get("dimensions") ?? ""),
          countryOfOrigin: String(formData.get("countryOfOrigin") ?? ""),
          hsnCode: String(formData.get("hsnCode") ?? ""),
          gstRatePercent: Number(formData.get("gstRatePercent") ?? 0),
          metaTitle: String(formData.get("metaTitle") ?? ""),
          metaDescription: String(formData.get("metaDescription") ?? ""),
          tags: String(formData.get("tags") ?? ""),
          pricePaise: Math.round(price * 100),
          compareAtPricePaise:
            compareAtPrice !== null ? Math.round(compareAtPrice * 100) : null,
          stock,
          categoryId,
          categoryIds,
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
          <h1>{initialProduct ? "Copy product" : "Add a product"}</h1>
          <p>
            {initialProduct
              ? "This copy starts as a draft. Review its SKU and copied stock before publishing."
              : "Create a product, upload its gallery, and keep it as a draft or publish it."}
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
            {error ? (
              <div className="admin-form-error-summary" role="alert">
                <strong>We couldn’t save this product.</strong>
                <p>{error}</p>
                {Object.entries(fieldErrors).length ? (
                  <ul>
                    {Object.entries(fieldErrors).map(([key, message]) => (
                      <li key={key}>
                        <strong>{getProductErrorLabel(key)}:</strong> {message}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
            <label className="account-field">
              <span>Product name</span>
              {fieldErrors.name ? (
                <span className="field-error" role="alert">{fieldErrors.name}</span>
              ) : null}
              <input
                aria-invalid={Boolean(fieldErrors.name)}
                className="account-input"
                maxLength={160}
                name="name"
                required
                defaultValue={initialProduct?.name}
                onChange={(event) => setProductName(event.currentTarget.value)}
              />
            </label>
            <fieldset className="account-field">
              <legend>Categories</legend>
              {fieldErrors.categoryIds ? (
                <span className="field-error" role="alert">{fieldErrors.categoryIds}</span>
              ) : null}
              <div className="flex flex-wrap gap-3">
                {categories.map((category) => (
                  <label key={category.id} className="flex items-center gap-2">
                    <input
                      defaultChecked={(initialProduct?.categoryIds ?? [initialProduct?.categoryId].filter(Boolean)).includes(category.id)}
                      name="categoryIds"
                      type="checkbox"
                      value={category.id}
                    />
                    <span>{formatCategoryDisplayName(category.name)}{category.isActive ? "" : " (inactive)"}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="admin-form-pair">
              <label className="account-field">
                <span>Price (₹)</span>
                {fieldErrors.pricePaise ? (
                  <span className="field-error" role="alert">{fieldErrors.pricePaise}</span>
                ) : null}
                <input
                  aria-invalid={Boolean(fieldErrors.pricePaise)}
                  className="account-input"
                  min="0.01"
                  name="price"
                  required
                  step="0.01"
                  type="number"
                  defaultValue={
                    initialProduct
                      ? (initialProduct.pricePaise / 100).toFixed(2)
                      : undefined
                  }
                />
              </label>
              <label className="account-field">
                <span>MRP (₹, optional)</span>
                {fieldErrors.compareAtPricePaise ? (
                  <span className="field-error" role="alert">
                    {fieldErrors.compareAtPricePaise}
                  </span>
                ) : null}
                <input
                  aria-invalid={Boolean(fieldErrors.compareAtPricePaise)}
                  className="account-input"
                  min="0.01"
                  name="compareAtPrice"
                  step="0.01"
                  type="number"
                  defaultValue={
                    initialProduct?.compareAtPricePaise
                      ? (initialProduct.compareAtPricePaise / 100).toFixed(2)
                      : ""
                  }
                />
              </label>
            </div>
            <div className="admin-form-pair">
              <label className="account-field">
                <span>Stock</span>
                {fieldErrors.stock ? (
                  <span className="field-error" role="alert">{fieldErrors.stock}</span>
                ) : null}
                <input
                  aria-invalid={Boolean(fieldErrors.stock)}
                  className="account-input"
                  min="0"
                  name="stock"
                  required
                  type="number"
                  defaultValue={initialProduct?.stock ?? 0}
                />
              </label>
              <label className="account-field">
                <span>Unique SKU</span>
                {fieldErrors.sku ? (
                  <span className="field-error" role="alert">{fieldErrors.sku}</span>
                ) : null}
                <input
                  aria-invalid={Boolean(fieldErrors.sku)}
                  autoCapitalize="characters"
                  className="account-input"
                  defaultValue={initialProduct?.sku}
                  maxLength={80}
                  name="sku"
                  pattern="[A-Za-z0-9][A-Za-z0-9._-]*(\([0-9]+\))?"
                  placeholder="e.g. TULSI-MALA-001"
                  required
                />
              </label>
            </div>
            <div className="account-field">
              <span>Description</span>
              <ProductDescriptionEditor
                disabled={isSaving}
                error={fieldErrors.description}
                initialValue={initialProduct?.description}
              />
            </div>
            <ProductTagsField
              error={fieldErrors.tags}
              onChange={setTagsText}
              value={tagsText}
            />
            <ProductSpecificationFields values={initialProduct} errors={fieldErrors} />
            <ProductSeoFields
              errors={fieldErrors}
              fallbackDescription={initialProduct?.shortDescription || initialProduct?.description}
              initialMetaDescription={initialProduct?.metaDescription}
              initialMetaTitle={initialProduct?.metaTitle}
              initialSlug={initialProduct?.slug}
              productName={productName}
            />
            <label className="account-field">
              <span>
                Product images (required: 1–8, JPEG, PNG or WebP, max 5 MB each)
              </span>
              {imageError ? (
                <span className="field-error" id="product-images-error" role="alert">
                  {imageError}
                </span>
              ) : null}
              <span
                aria-describedby={imageError ? "product-images-error" : undefined}
                aria-invalid={Boolean(imageError)}
                className={`admin-image-picker${isSaving || selectedImages.length >= MAX_PRODUCT_IMAGES ? " is-disabled" : ""}${imageError ? " is-invalid" : ""}`}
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
                      setFieldErrors((current) => ({
                        ...current,
                        images: imageError,
                      }));
                      setError(imageError);
                      return;
                    }
                    setFieldErrors((current) => {
                      const next = { ...current };
                      delete next.images;
                      for (const key of Object.keys(next)) {
                        if (key.startsWith("images.")) delete next[key];
                      }
                      return next;
                    });
                    appendSelectedImages(files);
                  }}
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
              are cropped to fill. Copied images keep their saved descriptions.
            </p>
            {selectedImages.length ? (
              <>
                <button
                  className="admin-text-link"
                  disabled={isSaving}
                  onClick={clearSelectedImages}
                  type="button"
                >
                  Remove all images
                </button>
                <ol
                  aria-label="Product image order"
                  className="admin-image-selections"
                >
                  {selectedImages.map((image, index) => (
                    <li
                      className={`admin-image-selection${dropTargetIndex === index ? " is-drop-target" : ""}`}
                      draggable={!isSaving}
                      key={image.key}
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
                          alt={`Preview of ${image.file?.name ?? `product image ${index + 1}`}`}
                          fill
                          sizes="112px"
                          src={image.previewUrl}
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
                      <span
                        className="admin-image-name"
                        title={image.file?.name ?? image.previewUrl}
                      >
                        {image.file?.name ?? `Image ${index + 1}`}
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
              </>
            ) : null}
            <label className="account-field">
              <span>Description for added images (optional)</span>
              <input
                className="account-input"
                maxLength={300}
                name="imageAlt"
              />
            </label>
            <div className="admin-checks">
              <label>
                <input
                  defaultChecked={initialProduct?.featured}
                  name="featured"
                  type="checkbox"
                />
                Featured on home page
              </label>
            </div>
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
