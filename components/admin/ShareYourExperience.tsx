"use client";

import { useEffect, useState } from "react";
import {
    Star,
    Loader2,
    Send,
    Pencil,
    CheckCircle2,
    Clock3,
    XCircle,
} from "lucide-react";

type Review = {
    id: string;
    rating: number;
    review: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    createdAt: string;
    updatedAt: string;
    approvedAt: string | null;
};

export default function ShareYourExperience() {
    const [rating, setRating] = useState(5);
    const [reviewText, setReviewText] = useState("");
    const [existingReview, setExistingReview] = useState<Review | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [editing, setEditing] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        loadReview();
    }, []);

    async function loadReview() {
        try {
            setLoading(true);

            const response = await fetch("/api/admin/studio-review", {
                method: "GET",
                cache: "no-store",
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load review");
            }

            if (data.review) {
                setExistingReview(data.review);
                setRating(data.review.rating);
                setReviewText(data.review.review);
            }
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Unable to load review"
            );
        } finally {
            setLoading(false);
        }
    }

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();

        setError("");
        setMessage("");

        if (reviewText.trim().length < 10) {
            setError("Please write at least 10 characters.");
            return;
        }

        try {
            setSaving(true);

            const response = await fetch("/api/admin/studio-review", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    rating,
                    review: reviewText,
                }),
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to submit review");
            }

            setExistingReview(data.review);
            setRating(data.review.rating);
            setReviewText(data.review.review);
            setEditing(false);
            setMessage(data.message || "Review submitted successfully.");
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Something went wrong"
            );
        } finally {
            setSaving(false);
        }
    }

    function startEditing() {
        if (!existingReview) return;

        setRating(existingReview.rating);
        setReviewText(existingReview.review);
        setEditing(true);
        setMessage("");
        setError("");
    }

    function cancelEditing() {
        if (existingReview) {
            setRating(existingReview.rating);
            setReviewText(existingReview.review);
        }

        setEditing(false);
        setError("");
        setMessage("");
    }

    function StatusLabel({ status }: { status: Review["status"] }) {
        if (status === "APPROVED") {
            return (
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-400">
                    <CheckCircle2 size={14} />
                    Approved
                </span>
            );
        }

        if (status === "REJECTED") {
            return (
                <span className="inline-flex items-center gap-2 rounded-full border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400">
                    <XCircle size={14} />
                    Rejected
                </span>
            );
        }

        return (
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-400">
                <Clock3 size={14} />
                Pending approval
            </span>
        );
    }

    if (loading) {
        return (
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
                <div className="flex items-center gap-3 text-sm text-zinc-400">
                    <Loader2 size={18} className="animate-spin" />
                    Loading your review...
                </div>
            </section>
        );
    }

    const showForm = !existingReview || editing;

    return (
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 sm:p-6">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <div className="mb-2 flex items-center gap-2">
                        <div className="rounded-lg bg-amber-400/10 p-2 text-amber-400">
                            <Star size={18} />
                        </div>
                        <h2 className="text-lg font-semibold text-white">
                            Share Your Experience
                        </h2>
                    </div>

                    <p className="max-w-xl text-sm leading-6 text-zinc-400">
                        Tell us about your experience with Picknnovate. Your feedback
                        helps us improve and helps other studios understand our service.
                    </p>
                </div>

                {existingReview && !editing && (
                    <StatusLabel status={existingReview.status} />
                )}
            </div>

            {existingReview && !editing ? (
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-5">
                    <div className="mb-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-1">
                            {Array.from({ length: 5 }).map((_, index) => (
                                <Star
                                    key={index}
                                    size={18}
                                    className={
                                        index < existingReview.rating
                                            ? "fill-amber-400 text-amber-400"
                                            : "text-zinc-700"
                                    }
                                />
                            ))}
                        </div>

                        <span className="text-xs text-zinc-500">
                            {existingReview.rating}/5
                        </span>
                    </div>

                    <p className="whitespace-pre-wrap text-sm leading-7 text-zinc-300">
                        {existingReview.review}
                    </p>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-4">
                        <p className="text-xs text-zinc-500">
                            {existingReview.status === "APPROVED"
                                ? "Your review is approved and ready to be displayed."
                                : existingReview.status === "REJECTED"
                                    ? "Your review was not approved. You can update and resubmit it."
                                    : "Your review is waiting for Super Admin approval."}
                        </p>

                        <button
                            type="button"
                            onClick={startEditing}
                            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-800"
                        >
                            <Pencil size={14} />
                            Edit Review
                        </button>
                    </div>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-5">

                    <div>
                        <label className="mb-4 block text-sm font-medium tracking-wide text-zinc-200">
                            Your Rating
                        </label>

                        <div className="inline-flex flex-col gap-3 rounded-2xl border border-zinc-700/70 bg-gradient-to-br from-zinc-800/70 to-zinc-950/90 p-5 shadow-lg shadow-black/20 sm:flex-row sm:items-center sm:gap-6 sm:px-6">
                            <div className="flex items-center gap-2">
                                {Array.from({ length: 5 }).map((_, index) => {
                                    const value = index + 1;
                                    const active = value <= rating;

                                    return (
                                        <button
                                            key={value}
                                            type="button"
                                            onClick={() => setRating(value)}
                                            onMouseEnter={() => { }}
                                            aria-label={`Rate ${value} out of 5`}
                                            aria-pressed={rating === value}
                                            className={`group relative flex h-11 w-11 items-center justify-center rounded-xl border transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${active
                                                    ? "border-amber-400/30 bg-amber-400/10 shadow-[0_0_18px_rgba(251,191,36,0.10)]"
                                                    : "border-zinc-700/60 bg-zinc-900/70 hover:border-amber-400/40 hover:bg-amber-400/5"
                                                }`}
                                        >
                                            <Star
                                                size={23}
                                                strokeWidth={1.7}
                                                className={`transition-all duration-200 ${active
                                                        ? "fill-amber-400 text-amber-400 drop-shadow-[0_0_5px_rgba(251,191,36,0.35)]"
                                                        : "fill-transparent text-zinc-500 group-hover:text-amber-300"
                                                    }`}
                                            />
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="hidden h-10 w-px bg-zinc-700 sm:block" />

                            <div className="flex items-center gap-3">
                                <div className="flex flex-col">
                                    <span className="text-lg font-semibold tracking-tight text-white">
                                        {rating}.0
                                        <span className="ml-1 text-sm font-normal text-zinc-500">
                                            / 5
                                        </span>
                                    </span>
                                    <span className="text-xs text-zinc-400">
                                        {rating === 5
                                            ? "Excellent"
                                            : rating === 4
                                                ? "Very Good"
                                                : rating === 3
                                                    ? "Good"
                                                    : rating === 2
                                                        ? "Fair"
                                                        : "Needs Improvement"}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <p className="mt-3 text-xs text-zinc-500">
                            Select the stars that best describe your experience.
                        </p>
                    </div>

                    <div>
                        <label
                            htmlFor="studio-review-text"
                            className="mb-2 block text-sm font-medium text-zinc-200"
                        >
                            Your Experience
                        </label>

                        <textarea
                            id="studio-review-text"
                            value={reviewText}
                            onChange={(e) => setReviewText(e.target.value)}
                            rows={5}
                            maxLength={2000}
                            placeholder="Share your experience using Picknnovate..."
                            className="w-full resize-y rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm leading-6 text-white outline-none transition placeholder:text-zinc-600 focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/10"
                            required
                            minLength={10}
                        />

                        <div className="mt-2 flex justify-between gap-3 text-xs text-zinc-500">
                            <span>Minimum 10 characters</span>
                            <span>{reviewText.length}/2000</span>
                        </div>
                    </div>

                    {existingReview && editing && (
                        <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2.5 text-xs leading-5 text-amber-300">
                            Updating your review will send it for approval again.
                        </p>
                    )}

                    {error && (
                        <p className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2.5 text-sm text-red-400">
                            {error}
                        </p>
                    )}

                    {message && (
                        <p className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-400">
                            {message}
                        </p>
                    )}

                    <div className="flex flex-wrap gap-3">
                        <button
                            type="submit"
                            disabled={saving || reviewText.trim().length < 10}
                            className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {saving ? (
                                <Loader2 size={16} className="animate-spin" />
                            ) : (
                                <Send size={16} />
                            )}
                            {saving
                                ? "Submitting..."
                                : existingReview
                                    ? "Update Review"
                                    : "Submit Review"}
                        </button>

                        {existingReview && editing && (
                            <button
                                type="button"
                                onClick={cancelEditing}
                                disabled={saving}
                                className="rounded-lg border border-zinc-700 px-5 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-zinc-800"
                            >
                                Cancel
                            </button>
                        )}
                    </div>
                </form>
            )}

            {error && !showForm && (
                <p className="mt-4 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2.5 text-sm text-red-400">
                    {error}
                </p>
            )}

            {message && !showForm && (
                <p className="mt-4 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-400">
                    {message}
                </p>
            )}
        </section>
    );
}