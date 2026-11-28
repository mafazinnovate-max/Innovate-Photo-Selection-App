"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Star,
    Search,
    Clock3,
    CheckCircle2,
    XCircle,
    Loader2,
    RefreshCw,
    MessageSquare,
    ShieldCheck,
    Save,
    Sparkles,
    ChevronDown,
    Filter,
} from "lucide-react";

type Review = {
    id: string;
    rating: number;
    review: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    isFeatured: boolean;
    displayOrder: number;
    approvedAt: string | null;
    adminNote: string | null;
    createdAt: string;
    updatedAt: string;
    studio: {
        id: string;
        name: string;
    };
    reviewedBy: {
        id: string;
        username: string;
    } | null;
};

type Filter = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

export default function SuperAdminReviewsPage() {
    const [reviews, setReviews] = useState<Review[]>([]);
    const [loading, setLoading] = useState(true);
    const [updatingId, setUpdatingId] = useState<string | null>(null);
    const [filter, setFilter] = useState<Filter>("ALL");
    const [ratingFilter, setRatingFilter] = useState("ALL");
    const [search, setSearch] = useState("");
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const loadReviews = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const response = await fetch("/api/super-admin/reviews", {
                cache: "no-store",
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load reviews.");
            }

            setReviews(data.reviews || []);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Unable to load reviews."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadReviews();
    }, [loadReviews]);

    async function updateReview(
        id: string,
        changes: Record<string, unknown>
    ) {
        try {
            setUpdatingId(id);
            setError("");
            setNotice("");

            const response = await fetch("/api/super-admin/reviews", {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ id, ...changes }),
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to update review.");
            }

            setNotice(data.message || "Review updated successfully.");
            await loadReviews();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Unable to update review."
            );
        } finally {
            setUpdatingId(null);
        }
    }

    const counts = useMemo(() => ({
        total: reviews.length,
        pending: reviews.filter((r) => r.status === "PENDING").length,
        approved: reviews.filter((r) => r.status === "APPROVED").length,
        rejected: reviews.filter((r) => r.status === "REJECTED").length,
    }), [reviews]);

    const filteredReviews = useMemo(() => {
        const query = search.trim().toLowerCase();

        return reviews.filter((review) => {
            const matchesStatus =
                filter === "ALL" || review.status === filter;

            const matchesRating =
                ratingFilter === "ALL" ||
                review.rating === Number(ratingFilter);

            const matchesSearch =
                !query ||
                review.studio.name.toLowerCase().includes(query) ||
                review.review.toLowerCase().includes(query);

            return matchesStatus && matchesRating && matchesSearch;
        });
    }, [reviews, filter, ratingFilter, search]);

    const filters: { label: string; value: Filter; count: number }[] = [
        { label: "All Reviews", value: "ALL", count: counts.total },
        { label: "Pending", value: "PENDING", count: counts.pending },
        { label: "Approved", value: "APPROVED", count: counts.approved },
        { label: "Rejected", value: "REJECTED", count: counts.rejected },
    ];

    return (
        <div className="min-h-screen space-y-6 bg-zinc-950 p-5 text-white sm:p-8">

            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <div className="mb-2 flex items-center gap-2 text-amber-400">
                        <MessageSquare size={18} />
                        <span className="text-xs font-semibold uppercase tracking-[0.2em]">
                            Studio Management
                        </span>
                    </div>

                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                        Studio Reviews
                    </h1>

                    <p className="mt-2 text-sm text-zinc-400">
                        Review, approve and manage feedback submitted by studios.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={loadReviews}
                    disabled={loading}
                    className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-50"
                >
                    <RefreshCw
                        size={16}
                        className={loading ? "animate-spin" : ""}
                    />
                    Refresh
                </button>
            </div>

            {/* Statistics */}
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <StatCard
                    label="Total Reviews"
                    value={counts.total}
                    icon={<MessageSquare size={19} />}
                    color="text-white"
                />
                <StatCard
                    label="Pending Approval"
                    value={counts.pending}
                    icon={<Clock3 size={19} />}
                    color="text-amber-400"
                />
                <StatCard
                    label="Approved"
                    value={counts.approved}
                    icon={<CheckCircle2 size={19} />}
                    color="text-emerald-400"
                />
                <StatCard
                    label="Rejected"
                    value={counts.rejected}
                    icon={<XCircle size={19} />}
                    color="text-red-400"
                />
            </div>

            {/* Messages */}
            {error && (
                <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                    {error}
                </div>
            )}

            {notice && (
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-400">
                    {notice}
                </div>
            )}

            {/* Filters */}
            <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 sm:p-5">

                {/* Status */}
                <div className="flex flex-wrap gap-2">
                    {filters.map((item) => (
                        <button
                            key={item.value}
                            type="button"
                            onClick={() => setFilter(item.value)}
                            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition ${filter === item.value
                                    ? "bg-white text-zinc-950"
                                    : "border border-zinc-700 bg-zinc-950 text-zinc-400 hover:text-white"
                                }`}
                        >
                            {item.label}
                            <span className="ml-2 opacity-70">
                                {item.count}
                            </span>
                        </button>
                    ))}
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">

                    {/* Search */}
                    <div className="relative flex-1">
                        <Search
                            size={17}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
                        />
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search studio or review..."
                            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 py-2.5 pl-10 pr-4 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-amber-400/50"
                        />
                    </div>

                    {/* Rating filter */}
                    <div className="relative sm:w-48">
                        <Filter
                            size={16}
                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
                        />
                        <select
                            value={ratingFilter}
                            onChange={(e) => setRatingFilter(e.target.value)}
                            className="w-full appearance-none rounded-xl border border-zinc-700 bg-zinc-950 py-2.5 pl-10 pr-9 text-sm text-zinc-300 outline-none focus:border-amber-400/50"
                        >
                            <option value="ALL">All Ratings</option>
                            <option value="5">5 Stars</option>
                            <option value="4">4 Stars</option>
                            <option value="3">3 Stars</option>
                            <option value="2">2 Stars</option>
                            <option value="1">1 Star</option>
                        </select>
                        <ChevronDown
                            size={16}
                            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500"
                        />
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                    <span>
                        Showing {filteredReviews.length} of {reviews.length} reviews
                    </span>

                    {(filter !== "ALL" || ratingFilter !== "ALL" || search) && (
                        <button
                            type="button"
                            onClick={() => {
                                setFilter("ALL");
                                setRatingFilter("ALL");
                                setSearch("");
                            }}
                            className="font-medium text-amber-400 hover:text-amber-300"
                        >
                            Clear filters
                        </button>
                    )}
                </div>
            </div>

            {/* Review List */}
            {loading ? (
                <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-zinc-400">
                    <Loader2 size={20} className="animate-spin" />
                    Loading studio reviews...
                </div>
            ) : filteredReviews.length === 0 ? (
                <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/20 px-5 text-center">
                    <div className="mb-4 rounded-2xl bg-zinc-800 p-4 text-zinc-400">
                        <MessageSquare size={25} />
                    </div>
                    <h3 className="font-semibold text-white">
                        No reviews found
                    </h3>
                    <p className="mt-2 text-sm text-zinc-500">
                        Try changing your filters or search term.
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {filteredReviews.map((review) => (
                        <ReviewCard
                            key={review.id}
                            review={review}
                            expanded={expandedId === review.id}
                            onToggle={() =>
                                setExpandedId((current) =>
                                    current === review.id ? null : review.id
                                )
                            }
                            updating={updatingId === review.id}
                            onUpdate={updateReview}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

function StatCard({
    label,
    value,
    icon,
    color,
}: {
    label: string;
    value: number;
    icon: React.ReactNode;
    color: string;
}) {
    return (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 sm:p-5">
            <div className={`mb-4 ${color}`}>{icon}</div>
            <p className="text-2xl font-bold tabular-nums text-white">
                {value}
            </p>
            <p className="mt-1 text-xs text-zinc-500 sm:text-sm">{label}</p>
        </div>
    );
}

function ReviewCard({
    review,
    expanded,
    onToggle,
    updating,
    onUpdate,
}: {
    review: Review;
    expanded: boolean;
    onToggle: () => void;
    updating: boolean;
    onUpdate: (id: string, changes: Record<string, unknown>) => Promise<void>;
}) {
    const [adminNote, setAdminNote] = useState(review.adminNote || "");
    const [displayOrder, setDisplayOrder] = useState(
        String(review.displayOrder)
    );

    useEffect(() => {
        setAdminNote(review.adminNote || "");
        setDisplayOrder(String(review.displayOrder));
    }, [review.adminNote, review.displayOrder]);

    const statusStyle = {
        PENDING: "border-amber-500/20 bg-amber-500/10 text-amber-400",
        APPROVED: "border-emerald-500/20 bg-emerald-500/10 text-emerald-400",
        REJECTED: "border-red-500/20 bg-red-500/10 text-red-400",
    }[review.status];

    return (
        <article className={`overflow-hidden rounded-2xl border bg-zinc-900/60 transition ${expanded ? "border-zinc-700" : "border-zinc-800 hover:border-zinc-700"
            }`}>

            {/* Compact clickable header */}
            <button
                type="button"
                onClick={onToggle}
                aria-expanded={expanded}
                className="flex w-full flex-wrap items-center justify-between gap-4 p-4 text-left sm:p-5"
            >
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="truncate text-sm font-semibold text-white sm:text-base">
                            {review.studio.name}
                        </h3>

                        <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${statusStyle}`}>
                            {review.status}
                        </span>

                        {review.isFeatured && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/20 bg-amber-400/10 px-2 py-1 text-[10px] font-medium text-amber-300">
                                <Sparkles size={11} />
                                Featured
                            </span>
                        )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                        <div className="flex items-center gap-1">
                            {Array.from({ length: 5 }).map((_, index) => (
                                <Star
                                    key={index}
                                    size={14}
                                    className={
                                        index < review.rating
                                            ? "fill-amber-400 text-amber-400"
                                            : "text-zinc-700"
                                    }
                                />
                            ))}
                            <span className="ml-1 text-xs font-semibold text-zinc-400">
                                {review.rating}/5
                            </span>
                        </div>

                        <span className="text-xs text-zinc-500">
                            {new Date(review.createdAt).toLocaleDateString()}
                        </span>

                        <span className="max-w-[260px] truncate text-xs text-zinc-500">
                            {review.review}
                        </span>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                    <span className="hidden text-xs text-zinc-500 sm:inline">
                        {expanded ? "Hide details" : "View details"}
                    </span>
                    <div className={`rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-zinc-400 transition-transform ${expanded ? "rotate-180" : ""
                        }`}>
                        <ChevronDown size={17} />
                    </div>
                </div>
            </button>

            {/* Expanded details */}
            {expanded && (
                <div className="space-y-5 border-t border-zinc-800 p-4 sm:p-5">

                    <div>
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                            Studio Feedback
                        </p>
                        <p className="whitespace-pre-wrap text-sm leading-7 text-zinc-300">
                            {review.review}
                        </p>
                    </div>

                    {/* Moderation actions */}
                    <div className="flex flex-wrap gap-2 border-t border-zinc-800 pt-5">
                        <button
                            type="button"
                            disabled={updating || review.status === "APPROVED"}
                            onClick={() => onUpdate(review.id, { status: "APPROVED" })}
                            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-400 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <CheckCircle2 size={15} />
                            Approve
                        </button>

                        <button
                            type="button"
                            disabled={updating || review.status === "REJECTED"}
                            onClick={() => onUpdate(review.id, { status: "REJECTED" })}
                            className="inline-flex items-center gap-2 rounded-lg bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-400 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <XCircle size={15} />
                            Reject
                        </button>

                        {review.status !== "PENDING" && (
                            <button
                                type="button"
                                disabled={updating}
                                onClick={() => onUpdate(review.id, { status: "PENDING" })}
                                className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-4 py-2.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-40"
                            >
                                <Clock3 size={15} />
                                Set Pending
                            </button>
                        )}

                        {review.status === "APPROVED" && (
                            <button
                                type="button"
                                disabled={updating}
                                onClick={() =>
                                    onUpdate(review.id, {
                                        isFeatured: !review.isFeatured,
                                    })
                                }
                                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium transition disabled:opacity-40 ${review.isFeatured
                                        ? "border-amber-400/30 bg-amber-400/10 text-amber-300"
                                        : "border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                                    }`}
                            >
                                <Sparkles size={15} />
                                {review.isFeatured
                                    ? "Remove Featured"
                                    : "Mark Featured"}
                            </button>
                        )}
                    </div>

                    {/* Display order and reviewer */}
                    <div className="grid gap-4 border-t border-zinc-800 pt-5 sm:grid-cols-2">
                        <div>
                            <label className="mb-2 block text-xs font-medium text-zinc-400">
                                Display Order
                            </label>

                            <div className="flex gap-2">
                                <input
                                    type="number"
                                    min="0"
                                    value={displayOrder}
                                    onChange={(e) => setDisplayOrder(e.target.value)}
                                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400/50"
                                />

                                <button
                                    type="button"
                                    disabled={updating || !/^\d+$/.test(displayOrder)}
                                    onClick={() =>
                                        onUpdate(review.id, {
                                            displayOrder: Number(displayOrder),
                                        })
                                    }
                                    className="rounded-lg border border-zinc-700 px-3 text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-40"
                                    title="Save display order"
                                >
                                    <Save size={16} />
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="mb-2 block text-xs font-medium text-zinc-400">
                                Last Reviewed By
                            </label>
                            <div className="flex min-h-10 items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-sm text-zinc-400">
                                <ShieldCheck size={15} />
                                {review.reviewedBy?.username || "Not reviewed yet"}
                            </div>
                        </div>
                    </div>

                    {/* Private note */}
                    <div className="border-t border-zinc-800 pt-5">
                        <label className="mb-2 block text-xs font-medium text-zinc-400">
                            Private Super Admin Note
                        </label>

                        <textarea
                            value={adminNote}
                            onChange={(e) => setAdminNote(e.target.value)}
                            rows={2}
                            maxLength={2000}
                            placeholder="Add an internal note. This will not be visible publicly."
                            className="w-full resize-y rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-amber-400/50"
                        />

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                            <p className="text-[11px] text-zinc-600">
                                Private note · {adminNote.length}/2000
                            </p>

                            <button
                                type="button"
                                disabled={updating}
                                onClick={() =>
                                    onUpdate(review.id, { adminNote })
                                }
                                className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-40"
                            >
                                <Save size={14} />
                                Save Note
                            </button>
                        </div>
                    </div>

                    {updating && (
                        <div className="flex items-center gap-2 text-xs text-amber-400">
                            <Loader2 size={14} className="animate-spin" />
                            Updating review...
                        </div>
                    )}
                </div>
            )}
        </article>
    );
}