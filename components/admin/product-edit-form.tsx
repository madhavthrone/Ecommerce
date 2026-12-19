"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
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
import { fetchWithTimeout } from "@/lib/fetch-client";
import { formatCategoryDisplayName } from "@/lib/store-data";

type Category = { id: string; name: string; isActive: boolean };
type EditableImage = { key: string; url: string; file?: File };
type Product = {
  id: string;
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
  isActive: boolean;
  featured: boolean;
  images: { id: string; url: string; altText: string }[];
};

const MAX_IMAGES = 8;

export function ProductEditForm({
  product,
  categories,
}: {
  product: Product;
  categories: Category[];
}) {
  const router = useRouter();
  const objectUrls = useRef(new Set<string>());
  const publishIntent = useRef(product.isActive);
  const submittingRef = useRef(false);
  const [isPublishing, setIsPublishing] = useState(product.isActive);
  const [images, setImages] = useState<EditableImage[]>(() =>
    product.images.map((image) => ({ key: image.id, url: image.url })),
  );
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [tagsText, setTagsText] = useState(product.tags.join(", "));
  const [productName, setProductName] = useState(product.name);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(
    () => () => {
      objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrls.current.clear();
    },
    [],
  );

  useEffect(() => {
    if (!isDirty || saving) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, saving]);

  function addImages(files: File[]) {
    const validationError = validateImageFiles(files, MAX_IMAGES - images.length);
    if (validationError) {
      setError(validationError);
      return;
    }
    const next = files.map((file) => {
      const url = URL.createObjectURL(file);
      objectUrls.current.add(url);
      return { key: url, url, file };
    });
    setImages((current) => [...current, ...next]);
    setError("");
    setIsDirty(true);
  }

  function removeImage(index: number) {
    const image = images[index];
    if (image?.file) {
      URL.revokeObjectURL(image.url);
      objectUrls.current.delete(image.url);
    }
    setImages((current) => current.filter((_, position) => position !== index));
    setIsDirty(true);
  }

  function removeAllImages() {
    for (const image of images) {
      if (image.file) {
        URL.revokeObjectURL(image.url);
        objectUrls.current.delete(image.url);
      }
    }
    setImages([]);
    setIsDirty(true);
  }

  function moveImage(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    setImages((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setIsDirty(true);
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    setError("");
    setFieldErrors({});
    if (images.length < 1) {
      setError("Keep at least one product image.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const sku = String(formData.get("sku") ?? "").trim();
    const categoryIds = formData.getAll("categoryIds").map((value) => String(value));
    const categoryId = categoryIds[0] ?? "";
    const price = Number(formData.get("price"));
    const mrp = String(formData.get("compareAtPrice") ?? "").trim();
    const compareAtPrice = mrp ? Number(mrp) : null;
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

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError("Check the highlighted product fields.");
      return;
    }

    submittingRef.current = true;
    setSaving(true);
    try {
      const persistedImages = [];
      for (const image of images) {
        const url = image.file
          ? (await uploadAdminImage(image.file)).url
          : image.url;
        persistedImages.push({
          url,
          altText: String(formData.get("imageAlt") || name),
        });
      }
      const response = await fetchWithTimeout(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          sku,
          slug: String(formData.get("slug") ?? ""),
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
          featured: formData.get("featured") === "on",
          isActive: publishIntent.current,
          images: persistedImages,
        }),
      });
      if (!response.ok) {
        const details = await getAdminApiErrorDetails(
          response,
          "Could not update product.",
        );
        if (details.fieldErrors) setFieldErrors(details.fieldErrors);
        throw new Error(details.message);
      }
      setIsDirty(false);
      router.push("/admin/products");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update product.");
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Catalogue</p>
          <h1>Edit product</h1>
          <p>Update product details, visibility, inventory, and image order.</p>
        </div>
      </header>
      <section className="admin-panel admin-form-panel">
        <form
          className="admin-form admin-product-form"
          noValidate
          onChange={() => setIsDirty(true)}
          onSubmit={saveProduct}
        >
          <label className="account-field">
            <span>Product name</span>
            <input
              aria-invalid={Boolean(fieldErrors.name)}
              className="account-input"
              defaultValue={product.name}
              maxLength={160}
              name="name"
              required
              onChange={(event) => setProductName(event.currentTarget.value)}
            />
            {fieldErrors.name ? (
              <span className="field-error" role="alert">{fieldErrors.name}</span>
            ) : null}
          </label>
          <label className="account-field">
            <span>Unique SKU</span>
            <input
              aria-invalid={Boolean(fieldErrors.sku)}
              autoCapitalize="characters"
              className="account-input"
              defaultValue={product.sku}
              maxLength={80}
              name="sku"
              pattern="[A-Za-z0-9][A-Za-z0-9._-]*(\([0-9]+\))?"
              required
            />
            {fieldErrors.sku ? (
              <span className="field-error" role="alert">{fieldErrors.sku}</span>
            ) : null}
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
                    defaultChecked={product.categoryIds.includes(category.id)}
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
              <input
                aria-invalid={Boolean(fieldErrors.pricePaise)}
                className="account-input"
                defaultValue={(product.pricePaise / 100).toFixed(2)}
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
                defaultValue={product.compareAtPricePaise ? (product.compareAtPricePaise / 100).toFixed(2) : ""}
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
          <label className="account-field">
            <span>Stock</span>
            <input
              aria-invalid={Boolean(fieldErrors.stock)}
              className="account-input"
              defaultValue={product.stock}
              min="0"
              name="stock"
              required
              step="1"
              type="number"
            />
            {fieldErrors.stock ? (
              <span className="field-error" role="alert">{fieldErrors.stock}</span>
            ) : null}
          </label>
          <div className="account-field">
            <span>Description</span>
            <ProductDescriptionEditor
              disabled={saving}
              initialValue={product.description}
            />
          </div>
          <ProductTagsField
            error={fieldErrors.tags}
            onChange={setTagsText}
            value={tagsText}
          />
          <ProductSpecificationFields values={product} errors={fieldErrors} />
          <ProductSeoFields
            errors={fieldErrors}
            fallbackDescription={product.shortDescription || product.description}
            initialMetaDescription={product.metaDescription}
            initialMetaTitle={product.metaTitle}
            initialSlug={product.slug}
            productName={productName}
          />
          <label className="account-field">
            <span>Images (1–8, JPEG/PNG/WebP, max 5 MB each)</span>
            <input
              accept="image/jpeg,image/png,image/webp"
              className="account-input admin-file-input"
              disabled={saving || images.length >= MAX_IMAGES}
              multiple
              onChange={(event) => {
                addImages(Array.from(event.currentTarget.files ?? []));
                event.currentTarget.value = "";
              }}
              type="file"
            />
          </label>
          <ol aria-label="Product image order" className="admin-image-selections">
            {images.map((image, index) => (
              <li className="admin-image-selection" key={image.key}>
                <div className="admin-image-selection__preview">
                  <Image alt={`Product image ${index + 1}`} fill sizes="112px" src={image.url} unoptimized />
                  <span className="admin-image-order">{String(index + 1).padStart(2, "0")}</span>
                  <button
                    aria-label={`Remove image ${index + 1}`}
                    className="admin-image-remove"
                    disabled={saving}
                    onClick={() => removeImage(index)}
                    type="button"
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </div>
                <span className="admin-image-name" title={image.file?.name ?? image.url}>
                  {image.file?.name ?? `Image ${index + 1}`}
                </span>
                <div className="admin-image-selection__actions">
                  <button disabled={saving || index === 0} onClick={() => moveImage(index, -1)} type="button">↑</button>
                  <button disabled={saving || index === images.length - 1} onClick={() => moveImage(index, 1)} type="button">↓</button>
                </div>
              </li>
            ))}
          </ol>
          <button
            className="admin-text-link"
            disabled={saving || images.length === 0}
            onClick={removeAllImages}
            type="button"
          >
            Remove all images
          </button>
          <label className="account-field">
            <span>Image description (optional)</span>
            <input className="account-input" defaultValue={product.images[0]?.altText ?? ""} maxLength={300} name="imageAlt" />
          </label>
          <div className="admin-checks">
            <label><input defaultChecked={product.featured} name="featured" type="checkbox" /> Featured on home page</label>
          </div>
          {error ? <p className="account-message" role="alert">{error}</p> : null}
          <div className="admin-product-form__submit">
            <button
              className="admin-secondary-action"
              disabled={saving}
              onClick={() => {
                publishIntent.current = false;
                setIsPublishing(false);
              }}
              type="submit"
            >
              {saving && !isPublishing ? "Saving draft…" : "Save as draft"}
            </button>
            <button
              className="admin-primary-action"
              disabled={saving}
              onClick={() => {
                publishIntent.current = true;
                setIsPublishing(true);
              }}
              type="submit"
            >
              {saving && isPublishing ? "Publishing…" : "Publish"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
