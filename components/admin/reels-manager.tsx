"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { parseInstagramInput } from "@/lib/instagram-input";
import {
  ReelsCylinder,
  type StoreReel,
} from "@/components/store/reels-cylinder";

type Reel = StoreReel & { isActive: boolean };
const blank = {
  instagramInput: "",
  title: "",
  caption: "",
  isActive: true,
};

export function ReelsManager() {
  const [reels, setReels] = useState<Reel[]>([]);
  const [draft, setDraft] = useState({ ...blank });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const draggedIndex = useRef<number | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const previewTriggerRef = useRef<HTMLButtonElement>(null);
  async function load() {
    const response = await fetch("/api/admin/reels", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Could not load reels.");
    setReels(data.reels);
  }
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/admin/reels", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.message || "Could not load reels.");
        if (!cancelled) setReels(data.reels);
      })
      .catch((error: unknown) => {
        if (!cancelled)
          setMessage(
            error instanceof Error ? error.message : "Could not load reels.",
          );
      });
    return () => {
      cancelled = true;
    };
  }, []);
  function resetForm() {
    setDraft({ ...blank });
    setEditingId(null);
  }

  useEffect(() => {
    if (!preview) return;
    const previewTrigger = previewTriggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    previewRef.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreview(false);
      if (event.key !== "Tab") return;
      const focusable = previewRef.current?.querySelectorAll<HTMLElement>(
        "button,a,iframe,[tabindex]:not([tabindex='-1'])",
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previewTrigger?.focus();
    };
  }, [preview]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      // Client preview validation gives immediate feedback; the API repeats this check.
      const instagram = parseInstagramInput(draft.instagramInput);
      const duplicate = reels.find(
        (reel) =>
          reel.shortcode === instagram.shortcode && reel.id !== editingId,
      );
      if (duplicate) {
        throw new Error(
          `This Instagram post is already in your list (${duplicate.title || duplicate.shortcode}). Use Edit on that reel to update it.`,
        );
      }
      const response = await fetch("/api/admin/reels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, id: editingId }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.message || "Could not save this reel.");
      await load();
      resetForm();
      setMessage("Reel saved.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not save this reel.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function mutate(method: "PATCH" | "DELETE", data: unknown) {
    const response = await fetch("/api/admin/reels", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await response.json();
    if (!response.ok)
      throw new Error(body.message || "Could not update reels.");
    await load();
  }
  let instagramPreview: { url: string; shortcode: string } | null = null;
  try {
    instagramPreview = parseInstagramInput(draft.instagramInput);
  } catch {
    instagramPreview = null;
  }
  async function move(index: number, delta: number) {
    const next = [...reels];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setReels(next);
    try {
      await mutate("PATCH", {
        action: "reorder",
        ids: next.map((reel) => reel.id),
      });
      setMessage("Reel order saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not reorder.");
      await load();
    }
  }
  function edit(reel: Reel) {
    setEditingId(reel.id);
    setDraft({
      instagramInput: reel.url,
      title: reel.title || "",
      caption: reel.caption || "",
      isActive: reel.isActive,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function reorderTo(targetIndex: number) {
    if (draggedIndex.current === null || draggedIndex.current === targetIndex)
      return;
    const next = [...reels];
    const [moved] = next.splice(draggedIndex.current, 1);
    next.splice(targetIndex, 0, moved);
    draggedIndex.current = null;
    setReels(next);
    try {
      await mutate("PATCH", {
        action: "reorder",
        ids: next.map((reel) => reel.id),
      });
      setMessage("Reel order saved.");
    } catch (error) {
      await load();
      setMessage(error instanceof Error ? error.message : "Could not reorder.");
    }
  }
  return (
    <section className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Store content</p>
          <h1>Instagram reels</h1>
          <p>
            Paste an Instagram reel link. Only its validated shortcode is saved.
          </p>
        </div>
        <button
          ref={previewTriggerRef}
          className="admin-secondary-action"
          type="button"
          onClick={() => setPreview(true)}
        >
          Preview section
        </button>
      </header>
      <div className="reels-admin-layout">
        <form
          className="reels-admin-form"
          onSubmit={(event) => void submit(event)}
        >
          <div className="reels-admin-panel-heading">
            <p className="section-kicker">
              {editingId ? "Update content" : "New content"}
            </p>
            <h2>{editingId ? "Edit reel" : "Add a reel"}</h2>
          </div>
          <label>
            Instagram URL or embed code
            <input
              required
              value={draft.instagramInput}
              onChange={(event) =>
                setDraft({ ...draft, instagramInput: event.target.value })
              }
              placeholder="https://www.instagram.com/reel/..."
            />
          </label>
          <div className="reels-admin-form__preview">
            {instagramPreview ? (
              <iframe
                title="Instagram reel preview"
                src={`https://www.instagram.com/reel/${encodeURIComponent(instagramPreview.shortcode)}/embed`}
                loading="lazy"
                sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
              />
            ) : (
              <span>Paste a reel link to preview its recognized post.</span>
            )}
          </div>
          <label>
            Title <small>Optional · up to 80 characters</small>
            <input
              maxLength={80}
              value={draft.title}
              onChange={(event) =>
                setDraft({ ...draft, title: event.target.value })
              }
            />
          </label>
          <label>
            Caption <small>Optional · up to 160 characters</small>
            <textarea
              maxLength={160}
              value={draft.caption}
              onChange={(event) =>
                setDraft({ ...draft, caption: event.target.value })
              }
            />
          </label>
          <label className="reels-admin-form__check">
            <input
              type="checkbox"
              checked={draft.isActive}
              onChange={(event) =>
                setDraft({ ...draft, isActive: event.target.checked })
              }
            />{" "}
            Visible on site
          </label>
          <div className="reels-admin-form__actions">
            <button className="admin-primary-action" disabled={busy}>
              {busy ? "Saving…" : editingId ? "Save changes" : "Add reel"}
            </button>
            {editingId ? (
              <button
                className="admin-secondary-action"
                type="button"
                onClick={resetForm}
              >
                Cancel edit
              </button>
            ) : null}
          </div>
          {message ? (
            <p role="status" className="reels-admin-message">
              {message}
            </p>
          ) : null}
        </form>
        <section
          className="reels-admin-list"
          aria-labelledby="reels-admin-list-heading"
        >
          <header className="reels-admin-list__header">
            <div className="reels-admin-panel-heading">
              <p className="section-kicker">Content library</p>
              <h2 id="reels-admin-list-heading">Added reels</h2>
            </div>
            <span className="reels-admin-count">
              {reels.length} {reels.length === 1 ? "reel" : "reels"}
            </span>
          </header>
          {reels.length ? (
            <>
              <label className="reels-admin-select-all">
                <input
                  type="checkbox"
                  checked={selected.length === reels.length}
                  onChange={(event) =>
                    setSelected(
                      event.target.checked ? reels.map((reel) => reel.id) : [],
                    )
                  }
                />{" "}
                Select all
              </label>
              <div className="reels-admin-list__items">
                {reels.map((reel, index) => (
                  <article
                    key={reel.id}
                    className="reels-admin-row"
                    draggable
                    onDragStart={() => {
                      draggedIndex.current = index;
                    }}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => void reorderTo(index)}
                  >
                    <input
                      aria-label={`Select ${reel.title || reel.shortcode}`}
                      type="checkbox"
                      checked={selected.includes(reel.id)}
                      onChange={(event) =>
                        setSelected(
                          event.target.checked
                            ? [...selected, reel.id]
                            : selected.filter((id) => id !== reel.id),
                        )
                      }
                    />
                    <span className="reels-admin-row__mark" aria-hidden="true">
                      IG
                    </span>
                    <div className="reels-admin-row__copy">
                      <strong>{reel.title || "Untitled reel"}</strong>
                      <span>{reel.shortcode}</span>
                    </div>
                    <label className="reels-admin-row__active">
                      <input
                        type="checkbox"
                        checked={reel.isActive}
                        onChange={(event) =>
                          void mutate("PATCH", {
                            action: "toggle",
                            id: reel.id,
                            isActive: event.target.checked,
                          }).catch((error) => setMessage(error.message))
                        }
                      />
                      Active
                    </label>
                    <div className="reels-admin-row__actions">
                      <button
                        type="button"
                        disabled={!index}
                        onClick={() => void move(index, -1)}
                        aria-label={`Move ${reel.title || reel.shortcode} up`}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={index === reels.length - 1}
                        onClick={() => void move(index, 1)}
                        aria-label={`Move ${reel.title || reel.shortcode} down`}
                      >
                        ↓
                      </button>
                      <button type="button" onClick={() => edit(reel)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm("Delete this reel?"))
                            void mutate("DELETE", { id: reel.id }).catch(
                              (error) => setMessage(error.message),
                            );
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              <div className="reels-admin-bulk">
                <button
                  type="button"
                  disabled={!selected.length}
                  onClick={async () => {
                    for (const id of selected)
                      await mutate("PATCH", {
                        action: "toggle",
                        id,
                        isActive: true,
                      });
                    setSelected([]);
                    setMessage("Selected reels activated.");
                  }}
                >
                  Activate selected
                </button>
                <button
                  type="button"
                  disabled={!selected.length}
                  onClick={async () => {
                    for (const id of selected)
                      await mutate("PATCH", {
                        action: "toggle",
                        id,
                        isActive: false,
                      });
                    setSelected([]);
                    setMessage("Selected reels deactivated.");
                  }}
                >
                  Deactivate selected
                </button>
                <button
                  type="button"
                  disabled={!selected.length}
                  onClick={async () => {
                    if (
                      !window.confirm(`Delete ${selected.length} selected reels?`)
                    )
                      return;
                    for (const id of selected)
                      await mutate("DELETE", { id });
                    setSelected([]);
                  }}
                >
                  Delete selected
                </button>
              </div>
            </>
          ) : (
            <div className="reels-admin-empty">
              <strong>No reels added yet</strong>
              <p>Paste a reel link in the form to start your content library.</p>
            </div>
          )}
        </section>
      </div>
      {preview && reels.length ? (
        <div
          className="reels-admin-modal"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreview(false);
          }}
        >
          <div
            ref={previewRef}
            className="reels-admin-modal__dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Preview reels section"
          >
            <button
              type="button"
              className="reels-admin-modal__close"
              onClick={() => setPreview(false)}
              aria-label="Close preview"
            >
              ×
            </button>
            <div className="reels-admin-modal__stage">
              <ReelsCylinder reels={reels.filter((reel) => reel.isActive)} />
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
