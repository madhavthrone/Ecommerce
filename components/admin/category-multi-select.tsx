"use client";

import { useId, useMemo, useRef, useState } from "react";
import { formatCategoryDisplayName } from "@/lib/store-data";

type CategoryOption = { id: string; name: string; isActive: boolean };

export function CategoryMultiSelect({
  categories,
  selectedIds,
  onChange,
}: {
  categories: CategoryOption[];
  selectedIds: string[];
  onChange: (categoryIds: string[]) => void;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedCategories = categories.filter((category) =>
    selectedSet.has(category.id),
  );
  const availableCategories = categories.filter((category) => {
    if (selectedSet.has(category.id)) return false;
    const name = formatCategoryDisplayName(category.name).toLocaleLowerCase();
    return name.includes(query.trim().toLocaleLowerCase());
  });

  function addCategory(categoryId: string) {
    if (selectedSet.has(categoryId)) return;
    onChange([...selectedIds, categoryId]);
    setQuery("");
    setIsOpen(true);
    inputRef.current?.focus();
  }

  function removeCategory(categoryId: string) {
    onChange(selectedIds.filter((id) => id !== categoryId));
    inputRef.current?.focus();
  }

  return (
    <div
      className="admin-category-picker"
      onBlur={(event) => {
        if (
          !(event.relatedTarget instanceof Node) ||
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setIsOpen(false);
        }
      }}
    >
      <div aria-live="polite" className="admin-category-picker__selected">
        {selectedCategories.length ? (
          selectedCategories.map((category) => {
            const name = formatCategoryDisplayName(category.name);
            return (
              <span className="admin-category-pill" key={category.id}>
                <span>
                  {name}
                  {!category.isActive ? " (inactive)" : ""}
                </span>
                <button
                  aria-label={`Remove ${name}`}
                  onClick={() => removeCategory(category.id)}
                  type="button"
                >
                  <span aria-hidden="true">×</span>
                </button>
              </span>
            );
          })
        ) : (
          <span className="admin-category-picker__empty">
            No categories selected yet.
          </span>
        )}
      </div>
      {selectedIds.map((categoryId) => (
        <input
          key={categoryId}
          name="categoryIds"
          type="hidden"
          value={categoryId}
        />
      ))}
      <label className="admin-category-picker__search" htmlFor={inputId}>
        <span>Search categories to add</span>
        <input
          autoComplete="off"
          className="account-input"
          id={inputId}
          onChange={(event) => {
            setQuery(event.currentTarget.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setIsOpen(false);
            } else if (event.key === "Enter") {
              event.preventDefault();
              if (availableCategories[0]) {
                addCategory(availableCategories[0].id);
              }
            }
          }}
          placeholder="Type a category name"
          ref={inputRef}
          type="search"
          value={query}
        />
      </label>
      {isOpen ? (
        <ul
          aria-label="Available categories"
          className="admin-category-picker__options"
        >
          {availableCategories.length ? (
            availableCategories.map((category) => {
              const name = formatCategoryDisplayName(category.name);
              return (
                <li key={category.id}>
                  <button
                    onClick={() => addCategory(category.id)}
                    type="button"
                  >
                    <span>{name}{!category.isActive ? " (inactive)" : ""}</span>
                    <span aria-hidden="true">Add</span>
                  </button>
                </li>
              );
            })
          ) : (
            <li className="admin-category-picker__no-results">
              No matching categories.
            </li>
          )}
        </ul>
      ) : null}
    </div>
  );
}
