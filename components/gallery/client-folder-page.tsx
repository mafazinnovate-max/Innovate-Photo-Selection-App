"use client";

import { completeCategory } from "@/actions/complete-category";
import { reopenCategory } from "@/actions/reopen-category";
import { saveSelections } from "@/actions/save-selections";
import SelectedAlbumPreview from "@/components/gallery/selected-album-preview";
import {
  ArrowLeft,
  BookOpen,
  Check,
  LocateFixedIcon,
  Lock,
  PhoneCall,
  Unlock,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

interface GalleryImage {
  id: string;
  imageUrl: string;
  thumbnailUrl: string;
  fileName: string | null;
  isSelected: boolean;
  comment: string | null;
}

interface SelectionCategory {
  folderId: string;
  folderName: string;
  selectedCount: number;
}

interface ClientFolderPageProps {
  images: GalleryImage[];
  folderName: string;
  folderId: string;
  shareId: string;
  maxSelections: number | null;
  parentId?: string | null;
  selectionSummary: SelectionCategory[];
  selectionStatus: "SELECTING" | "COMPLETED";
  studio: {
    name: string;
    logoUrl: string | null;
    logoZoom: number;
    logoPositionX: number;
    logoPositionY: number;
    phone: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
  } | null;
}

const AUTO_SAVE_DELAY = 3000;

export default function ClientFolderPage({
  images,
  folderName,
  folderId,
  shareId,
  maxSelections,
  parentId,
  studio,
  selectionSummary,
  selectionStatus,
}: ClientFolderPageProps) {
  const [selectedImages, setSelectedImages] = useState(
    images.filter((img) => img.isSelected).map((img) => img.id),
  );

  const adjustedSelectionSummary = selectionSummary.map((category) => ({
    ...category,
    selectedCount:
      category.selectedCount +
      (category.folderId === folderId
        ? selectedImages.length - category.selectedCount
        : 0),
  }));

  const totalSelected = adjustedSelectionSummary.reduce(
    (total, category) => total + category.selectedCount,
    0,
  );

  const [comments, setComments] = useState<Record<string, string>>(
    Object.fromEntries(
      images.map((img) => [img.id, img.comment || ""]),
    ),
  );

  const [showSelectedOnly, setShowSelectedOnly] = useState(false);
  const [showAlbumPreview, setShowAlbumPreview] = useState(false);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [visibleCount, setVisibleCount] = useState(20);
  const [savedScrollY, setSavedScrollY] = useState(0);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isZoomed, setIsZoomed] = useState(false);

  const [isBrowserBack, setIsBrowserBack] = useState(false);

  const [slideDirection, setSlideDirection] = useState<
    "left" | "right" | null
  >(null);

  const [showLimitWarning, setShowLimitWarning] = useState(false);

  const [showCommentedOnly, setShowCommentedOnly] = useState(false);

  const [pendingNavigation, setPendingNavigation] =
    useState<string | null>(null);

  /*
   * Category completion status
   */
  const [currentSelectionStatus, setCurrentSelectionStatus] =
    useState(selectionStatus);

  const [isCompleting, setIsCompleting] = useState(false);
  const [isReopening, setIsReopening] = useState(false);
  const [categoryActionError, setCategoryActionError] = useState(false);

  /*
   * Mobile compact action bar
   */
  const [showMobileActionBar, setShowMobileActionBar] =
    useState(false);

  const [superAdminLogoUrl, setSuperAdminLogoUrl] =
    useState<string | null>(null);

  const lastTapRef = useRef(0);
  const pinchDistanceRef = useRef(0);
  const commentDebounceRef = useRef<NodeJS.Timeout | null>(null);

  const swipeStartTime = useRef(0);

  const loaderRef = useRef<HTMLDivElement | null>(null);
  const scrollRestoredRef = useRef(false);

  const touchStartX = useRef(0);
  const touchEndX = useRef(0);

  const selectedImagesRef = useRef(selectedImages);
  const commentsRef = useRef(comments);

  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const inFlightSaveRef = useRef<Promise<boolean> | null>(null);

  const versionRef = useRef(0);
  const savedVersionRef = useRef(0);

  const guardActiveRef = useRef(false);
  const leavingRef = useRef(false);

  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const limitTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  /*
   * Used only to determine when the original category action
   * section has completely left the mobile viewport.
   */
  const categoryStatusRef =
    useRef<HTMLDivElement | null>(null);

  const router = useRouter();

  const isCompleted =
    currentSelectionStatus === "COMPLETED";

  const isDirty = () =>
    versionRef.current !== savedVersionRef.current;

  useEffect(() => {
    const loadLogo = async () => {
      try {
        const response = await fetch("/api/public-logo");
        const data = await response.json();

        if (data.success && data.logoUrl) {
          setSuperAdminLogoUrl(data.logoUrl);
        }
      } catch (error) {
        console.error(
          "Failed to load Picknnovate logo:",
          error,
        );
      }
    };

    loadLogo();
  }, []);

  /*
   * MOBILE ACTION BAR
   *
   * IMPORTANT:
   * The main category section is NOT sticky.
   * Only this small action bar becomes fixed
   * after the original category status section
   * has completely left the viewport.
   */
  useEffect(() => {
    const categoryStatusElement =
      categoryStatusRef.current;

    if (!categoryStatusElement) {
      return;
    }

    const observer =
      new IntersectionObserver(
        ([entry]) => {
          if (window.innerWidth >= 768) {
            setShowMobileActionBar(false);
            return;
          }

          setShowMobileActionBar(
            !entry.isIntersecting,
          );
        },
        {
          threshold: 0,
        },
      );

    observer.observe(categoryStatusElement);

    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setShowMobileActionBar(false);
        return;
      }

      const rect =
        categoryStatusElement.getBoundingClientRect();

      const isVisible =
        rect.bottom > 0 &&
        rect.top < window.innerHeight;

      setShowMobileActionBar(!isVisible);
    };

    window.addEventListener(
      "resize",
      handleResize,
    );

    handleResize();

    return () => {
      observer.disconnect();

      window.removeEventListener(
        "resize",
        handleResize,
      );
    };
  }, []);

  const clearAutoSaveTimer = () => {
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
      autoSaveTimeoutRef.current = null;
    }
  };

  const saveNow = async (): Promise<boolean> => {
    clearAutoSaveTimer();

    if (inFlightSaveRef.current) {
      const ok = await inFlightSaveRef.current;

      if (!ok) return false;

      if (!isDirty()) return true;

      return saveNow();
    }

    if (!isDirty()) {
      setHasUnsavedChanges(false);
      return true;
    }

    const snapshotVersion = versionRef.current;

    const savePromise = (async (): Promise<boolean> => {
      setIsSaving(true);

      try {
        const result: unknown = await saveSelections({
          folderId,
          selectedImages: selectedImagesRef.current,
          comments: commentsRef.current,
        });

        if (
          result &&
          typeof result === "object" &&
          "success" in result &&
          (result as { success?: unknown }).success === false
        ) {
          throw new Error("Save failed");
        }

        savedVersionRef.current = snapshotVersion;

        return true;
      } catch (error) {
        console.error(
          "Failed to save selections:",
          error,
        );

        return false;
      } finally {
        inFlightSaveRef.current = null;
        setIsSaving(false);
      }
    })();

    inFlightSaveRef.current = savePromise;

    const ok = await savePromise;

    if (!ok) return false;

    if (isDirty()) {
      return saveNow();
    }

    clearAutoSaveTimer();

    setHasUnsavedChanges(false);

    return true;
  };

  const scheduleAutoSave = () => {
    clearAutoSaveTimer();

    autoSaveTimeoutRef.current = setTimeout(() => {
      autoSaveTimeoutRef.current = null;
      void saveNow();
    }, AUTO_SAVE_DELAY);
  };

  const ensureHistoryGuard = () => {
    if (
      guardActiveRef.current ||
      typeof window === "undefined"
    ) {
      return;
    }

    window.history.pushState(
      window.history.state,
      "",
      window.location.href,
    );

    guardActiveRef.current = true;
  };

  const markDirty = () => {
    versionRef.current += 1;

    setHasUnsavedChanges(true);

    ensureHistoryGuard();

    scheduleAutoSave();
  };

  /*
   * PHOTO SELECTION
   *
   * Completed category = completely locked.
   */
  const toggleSelect = (id: string) => {
    if (isCompleted) return;

    const current = selectedImagesRef.current;

    const alreadySelected = current.includes(id);

    if (alreadySelected) {
      const next = current.filter(
        (item) => item !== id,
      );

      selectedImagesRef.current = next;

      setSelectedImages(next);

      markDirty();

      return;
    }

    if (
      maxSelections !== null &&
      totalSelected >= maxSelections
    ) {
      setShowLimitWarning(true);

      if (limitTimeoutRef.current) {
        clearTimeout(limitTimeoutRef.current);
      }

      limitTimeoutRef.current = setTimeout(() => {
        setShowLimitWarning(false);
      }, 2500);

      return;
    }

    const next = [...current, id];

    selectedImagesRef.current = next;

    setSelectedImages(next);

    markDirty();
  };

  const updateComment = (
    id: string,
    value: string,
  ) => {
    if (isCompleted) return;

    const next = {
      ...commentsRef.current,
      [id]: value,
    };

    commentsRef.current = next;

    setComments(next);

    markDirty();
  };

  let filteredImages = images;

  if (showSelectedOnly) {
    filteredImages = filteredImages.filter(
      (image) =>
        selectedImages.includes(image.id),
    );
  }

  if (showCommentedOnly) {
    filteredImages = filteredImages.filter(
      (image) =>
        (comments[image.id] || "")
          .trim()
          .length > 0,
    );
  }

  const visibleImages =
    filteredImages.slice(0, visibleCount);

  const selectedAlbumImages = selectedImages
    .map((id) => images.find((image) => image.id === id))
    .filter((image): image is GalleryImage => Boolean(image))
    .map(({ id, imageUrl, fileName }) => ({
      id,
      imageUrl,
      fileName,
    }));

  const getSelectionNumber = (
    imageId: string,
  ) => {
    return (
      selectedImages.indexOf(imageId) + 1
    );
  };

  /*
   * Infinite loading
   */
  useEffect(() => {
    const observer =
      new IntersectionObserver(
        (entries) => {
          const firstEntry = entries[0];

          if (
            firstEntry.isIntersecting &&
            visibleCount <
            filteredImages.length
          ) {
            setVisibleCount(
              (prev) => prev + 20,
            );
          }
        },
        {
          threshold: 0.5,
        },
      );

    const currentLoader =
      loaderRef.current;

    if (currentLoader) {
      observer.observe(currentLoader);
    }

    return () => {
      if (currentLoader) {
        observer.unobserve(
          currentLoader,
        );
      }
    };
  }, [
    visibleCount,
    filteredImages.length,
  ]);

  /*
   * Browser back protection
   */
  useEffect(() => {
    const handlePopState = () => {
      if (
        !guardActiveRef.current ||
        leavingRef.current
      ) {
        return;
      }

      if (isDirty()) {
        window.history.pushState(
          window.history.state,
          "",
          window.location.href,
        );

        setSaveError(false);

        setPendingNavigation(null);

        setIsBrowserBack(true);

        setShowLeaveModal(true);

        return;
      }

      guardActiveRef.current = false;

      window.history.back();
    };

    window.addEventListener(
      "popstate",
      handlePopState,
    );

    return () => {
      window.removeEventListener(
        "popstate",
        handlePopState,
      );
    };
  }, []);

  /*
   * Browser close / refresh protection
   */
  useEffect(() => {
    const handleBeforeUnload = (
      event: BeforeUnloadEvent,
    ) => {
      if (
        isDirty() ||
        inFlightSaveRef.current
      ) {
        event.preventDefault();
        event.returnValue = "";
      }
    };

    window.addEventListener(
      "beforeunload",
      handleBeforeUnload,
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        handleBeforeUnload,
      );
    };
  }, []);

  useEffect(() => {
    const savedScroll = sessionStorage.getItem(
      `gallery-scroll-${shareId}-${folderId}`,
    );

    if (!savedScroll || scrollRestoredRef.current) {
      return;
    }

    const scrollY = Number(savedScroll);

    if (!Number.isFinite(scrollY)) {
      return;
    }

    scrollRestoredRef.current = true;

    requestAnimationFrame(() => {
      window.scrollTo({
        top: scrollY,
        behavior: "auto",
      });
    });
  }, [shareId, folderId]);

  /*
   * Cleanup
   */
  useEffect(() => {
    return () => {
      if (
        autoSaveTimeoutRef.current
      ) {
        clearTimeout(
          autoSaveTimeoutRef.current,
        );
      }

      if (
        toastTimeoutRef.current
      ) {
        clearTimeout(
          toastTimeoutRef.current,
        );
      }

      if (
        limitTimeoutRef.current
      ) {
        clearTimeout(
          limitTimeoutRef.current,
        );
      }

      if (
        commentDebounceRef.current
      ) {
        clearTimeout(
          commentDebounceRef.current,
        );
      }
    };
  }, []);

  const showSavedToast = () => {
    setShowSuccessToast(true);

    if (toastTimeoutRef.current) {
      clearTimeout(
        toastTimeoutRef.current,
      );
    }

    toastTimeoutRef.current =
      setTimeout(() => {
        setShowSuccessToast(false);
      }, 4000);
  };

  /*
   * Manual save
   */
  const handleConfirmSave = async () => {
    if (isSaving) return;

    setSaveError(false);

    const ok = await saveNow();

    if (ok) {
      setShowConfirmModal(false);

      showSavedToast();
    } else {
      setSaveError(true);
    }
  };

  /*
   * COMPLETE CATEGORY
   */
  const handleCompleteCategory =
    async () => {
      if (
        isCompleting ||
        isCompleted
      ) {
        return;
      }

      setCategoryActionError(false);

      setIsCompleting(true);

      try {
        /*
         * First save current photo selections.
         */
        const saved = await saveNow();

        if (!saved) {
          setCategoryActionError(true);
          return;
        }

        /*
         * Then mark category completed.
         */
        const result =
          await completeCategory({
            folderId,
            shareId,
          });

        if (!result.success) {
          throw new Error(
            "Could not complete category",
          );
        }

        setCurrentSelectionStatus(
          "COMPLETED",
        );

        setHasUnsavedChanges(false);
      } catch (error) {
        console.error(
          "Failed to complete category:",
          error,
        );

        setCategoryActionError(true);
      } finally {
        setIsCompleting(false);
      }
    };

  /*
   * SELECT PHOTOS AGAIN
   */
  const handleReopenCategory =
    async () => {
      if (
        isReopening ||
        !isCompleted
      ) {
        return;
      }

      setCategoryActionError(false);

      setIsReopening(true);

      try {
        const result =
          await reopenCategory({
            folderId,
            shareId,
          });

        if (!result.success) {
          throw new Error(
            "Could not reopen category",
          );
        }

        setCurrentSelectionStatus(
          "SELECTING",
        );
      } catch (error) {
        console.error(
          "Failed to reopen category:",
          error,
        );

        setCategoryActionError(true);
      } finally {
        setIsReopening(false);
      }
    };

  const navigateTo = (
    url: string,
  ) => {
    leavingRef.current = true;

    if (guardActiveRef.current) {
      guardActiveRef.current = false;

      router.replace(url);
    } else {
      router.push(url);
    }
  };

  const backUrl = parentId
    ? `/gallery/${shareId}?parentId=${parentId}`
    : `/gallery/${shareId}`;

  const handleLogoClick = () => {
    setSavedScrollY(window.scrollY);

    sessionStorage.setItem(
      `gallery-scroll-${shareId}-${folderId}`,
      String(window.scrollY),
    );

    if (
      hasUnsavedChanges ||
      isDirty()
    ) {
      setSaveError(false);

      setIsBrowserBack(false);

      setPendingNavigation(null);

      setShowLeaveModal(true);

      return;
    }

    navigateTo(backUrl);
  };

  const handleStayHere = () => {
    setShowLeaveModal(false);

    setPendingNavigation(null);

    setIsBrowserBack(false);

    setSaveError(false);
  };

  const handleLeavePage =
    async () => {
      if (isSaving) return;

      setSaveError(false);

      const ok = await saveNow();

      if (!ok) {
        setSaveError(true);
        return;
      }

      setShowLeaveModal(false);

      if (pendingNavigation) {
        navigateTo(
          pendingNavigation,
        );

        return;
      }

      if (isBrowserBack) {
        leavingRef.current = true;

        if (
          guardActiveRef.current
        ) {
          guardActiveRef.current =
            false;

          window.history.go(-2);
        } else {
          window.history.back();
        }

        return;
      }

      leavingRef.current = true;
      window.history.back();
    };

  /*
   * Lightbox
   */
  const handleDoubleTap = () => {
    if (zoom > 1) {
      setZoom(1);

      setIsZoomed(false);

      setPosition({
        x: 0,
        y: 0,
      });
    } else {
      setZoom(2);

      setIsZoomed(true);
    }
  };

  const handleTap = () => {
    const now = Date.now();

    const DOUBLE_PRESS_DELAY = 300;

    if (
      now - lastTapRef.current <
      DOUBLE_PRESS_DELAY
    ) {
      handleDoubleTap();
    }

    lastTapRef.current = now;
  };

  const getDistance = (
    touches: React.TouchList,
  ) => {
    const dx =
      touches[0].clientX -
      touches[1].clientX;

    const dy =
      touches[0].clientY -
      touches[1].clientY;

    return Math.sqrt(
      dx * dx +
      dy * dy,
    );
  };

  const currentImage =
    images.find(
      (img) =>
        img.id === activeImage,
    );

  useEffect(() => {
    if (activeImage !== null) {
      document.body.style.overflow =
        "hidden";
    } else {
      document.body.style.overflow =
        "";
    }

    return () => {
      document.body.style.overflow =
        "";
    };
  }, [activeImage]);

  const goNext = () => {
    setSlideDirection("left");

    setTimeout(() => {
      if (activeImage === null)
        return;

      const currentIndex =
        images.findIndex(
          (img) =>
            img.id === activeImage,
        );

      const nextImage =
        images[
        (currentIndex + 1) %
        images.length
        ];

      setActiveImage(
        nextImage.id,
      );

      setSlideDirection(null);
    }, 120);
  };

  const goPrevious = () => {
    setSlideDirection("right");

    setTimeout(() => {
      if (activeImage === null)
        return;

      const currentIndex =
        images.findIndex(
          (img) =>
            img.id === activeImage,
        );

      const previousIndex =
        (currentIndex -
          1 +
          images.length) %
        images.length;

      setActiveImage(
        images[previousIndex].id,
      );

      setSlideDirection(null);
    }, 120);
  };

  useEffect(() => {
    const handleKeyDown = (
      e: KeyboardEvent,
    ) => {
      if (activeImage === null)
        return;

      if (
        e.key === "ArrowRight"
      ) {
        goNext();
      }

      if (
        e.key === "ArrowLeft"
      ) {
        goPrevious();
      }

      if (e.key === "Escape") {
        setActiveImage(null);
      }
    };

    window.addEventListener(
      "keydown",
      handleKeyDown,
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown,
      );
    };
  }, [activeImage]);

  useEffect(() => {
    if (!activeImage) return;

    const currentIndex =
      images.findIndex(
        (img) =>
          img.id === activeImage,
      );

    const nextImage =
      images[
      (currentIndex + 1) %
      images.length
      ];

    const prevImage =
      images[
      (currentIndex -
        1 +
        images.length) %
      images.length
      ];

    [nextImage, prevImage].forEach(
      (img) => {
        const preload =
          new window.Image();

        preload.src =
          img.imageUrl;
      },
    );
  }, [activeImage, images]);

  const handleTouchStart = (
    e: React.TouchEvent,
  ) => {
    swipeStartTime.current =
      Date.now();

    if (e.touches.length === 2) {
      pinchDistanceRef.current =
        getDistance(e.touches);
    } else {
      touchStartX.current =
        e.changedTouches[0].screenX;
    }
  };

  const handleTouchMove = (
    e: React.TouchEvent,
  ) => {
    if (
      e.touches.length === 2
    ) {
      const currentDistance =
        getDistance(e.touches);

      const scale =
        currentDistance /
        pinchDistanceRef.current;

      const nextZoom = Math.min(
        Math.max(scale, 1),
        4,
      );

      setZoom(nextZoom);

      setIsZoomed(
        nextZoom > 1,
      );
    }
  };

  const handleTouchEnd = (
    e: React.TouchEvent,
  ) => {
    if (isZoomed) return;

    touchEndX.current =
      e.changedTouches[0].screenX;

    const distance =
      touchStartX.current -
      touchEndX.current;

    const duration =
      Date.now() -
      swipeStartTime.current;

    const velocity =
      Math.abs(distance) /
      duration;

    if (
      Math.abs(distance) < 50 ||
      velocity < 0.3
    ) {
      return;
    }

    if (distance > 0) {
      goNext();
    } else {
      goPrevious();
    }
  };

  return (
    <div className="min-h-screen bg-black text-white">
      {/* =====================================================
          HEADER
          ===================================================== */}

      <div className="mx-auto max-w-7xl border-b border-zinc-800 bg-black px-4 py-6 sm:px-5 sm:py-8">
        <div className="flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
          {/* Studio Branding */}
          <div
            className="flex cursor-pointer items-center gap-4"
            onClick={handleLogoClick}
          >
            <ArrowLeft
              size={18}
              className="shrink-0 text-zinc-400 transition-colors hover:text-white"
            />

            <div className="flex min-w-0 items-center gap-4">
              {/* Studio Logo */}
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border border-white/10 bg-white/[0.03] shadow-2xl sm:h-24 sm:w-24">
                {studio?.logoUrl ? (
                  <div
                    className="absolute inset-0 flex items-center justify-center"
                    style={{
                      transform: `
                        translate(
                          ${studio.logoPositionX * (80 / 176)}px,
                          ${studio.logoPositionY * (80 / 176)}px
                        )
                        scale(${studio.logoZoom * (80 / 176)})
                      `,
                    }}
                  >
                    <img
                      src={studio.logoUrl}
                      alt={studio.name}
                      width={176}
                      height={176}
                      draggable={false}
                      className="h-[176px] w-[176px] max-w-none object-contain"
                    />
                  </div>
                ) : (
                  <div className="flex h-full w-full items-center justify-center px-2 text-center">
                    <span className="text-xs font-medium text-zinc-500">
                      {studio?.name || "Studio"}
                    </span>
                  </div>
                )}
              </div>

              {/* Studio Name */}
              <div className="min-w-0">
                <h2 className="break-words bg-gradient-to-r from-white via-zinc-200 to-zinc-500 bg-clip-text text-xl font-semibold tracking-[0.06em] text-transparent sm:text-2xl">
                  {studio?.name || "Studio"}
                </h2>

                <div className="mt-2 flex items-center gap-2">
                  <span className="h-px w-8 bg-gradient-to-r from-transparent to-zinc-600" />
                  <span className="h-1 w-1 animate-pulse rounded-full bg-zinc-400" />
                  <span className="h-px w-8 bg-gradient-to-l from-transparent to-zinc-600" />
                </div>
              </div>
            </div>
          </div>

          {/* Contact */}
          {studio && (
            <div className="w-full max-w-lg space-y-4 text-sm text-zinc-300 lg:w-auto">
              {studio.phone && (
                <div className="flex items-start gap-3">
                  <PhoneCall
                    size={18}
                    className="mt-0.5 shrink-0 text-zinc-400"
                  />

                  <a
                    href={`tel:${studio.phone}`}
                    className="break-words transition-colors hover:text-white"
                  >
                    {studio.phone}
                  </a>
                </div>
              )}

              {(studio.address || studio.city || studio.state) && (
                <div className="flex items-start gap-3">
                  <LocateFixedIcon
                    size={18}
                    className="mt-0.5 shrink-0 text-zinc-400"
                  />

                  <p className="break-words leading-6">
                    {[
                      studio.address,
                      studio.city,
                      studio.state,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* =====================================================
          MAIN CATEGORY SECTION
          ===================================================== */}

      <div className="border-b border-zinc-800 bg-black">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-5 sm:py-6">
          <div className="flex flex-col gap-5">
            {/* Category Heading */}
            <div>
              <h1 className="text-2xl font-bold">
                {folderName}
              </h1>

              <p className="mt-1 text-sm text-zinc-400">
                {isCompleted
                  ? "Your photo selection has been completed."
                  : "Select your favourite photos"}
              </p>
            </div>

            {/* Category Status */}
            <div
              ref={categoryStatusRef}
              className={`rounded-2xl border p-4 sm:p-5 ${isCompleted
                ? "border-green-500/30 bg-green-500/10"
                : "border-amber-500/30 bg-amber-500/10"
                }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${isCompleted
                    ? "bg-green-500/15 text-green-400"
                    : "bg-amber-500/15 text-amber-300"
                    }`}
                >
                  {isCompleted ? (
                    <Lock size={18} />
                  ) : (
                    <Unlock size={18} />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h2
                    className={`text-sm font-semibold sm:text-base ${isCompleted
                      ? "text-green-300"
                      : "text-amber-300"
                      }`}
                  >
                    {isCompleted
                      ? "Selection Complete"
                      : "Selection in Progress"}
                  </h2>

                  <p className="mt-1 text-xs leading-5 text-zinc-400 sm:text-sm">
                    {isCompleted
                      ? "This category is locked. Your selections cannot be changed unless you choose to select photos again."
                      : "You can select and comment on photos. Complete the category when you are finished."}
                  </p>
                </div>
              </div>

              {categoryActionError && (
                <p className="mt-3 text-sm text-red-400">
                  Something went wrong. Please try again.
                </p>
              )}

              {isCompleted ? (
                <button
                  onClick={
                    handleReopenCategory
                  }
                  disabled={
                    isReopening
                  }
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-black transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Unlock
                    size={16}
                  />

                  {isReopening
                    ? "Opening Photos..."
                    : "Select Photos Again"}
                </button>
              ) : (
                <button
                  onClick={
                    handleCompleteCategory
                  }
                  disabled={
                    isCompleting ||
                    isSaving
                  }
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-black transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Check
                    size={17}
                  />

                  {isCompleting
                    ? "Completing Category..."
                    : "Complete Category"}
                </button>
              )}
            </div>

            {/* =================================================
                SELECTION CONTROL PANEL
                ================================================= */}

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
              {/* Panel Header */}
              <div className="border-b border-white/10 px-4 py-4 sm:px-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-zinc-500">
                      Selection Overview
                    </p>

                    <p className="mt-1 text-sm text-zinc-400">
                      Review your selected photos and category counts.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${isCompleted
                        ? "bg-green-400"
                        : "bg-amber-400"
                        }`}
                    />

                    <span className="text-xs text-zinc-500">
                      {isCompleted
                        ? "Finalized"
                        : "In progress"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Main Summary */}
              <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(220px,0.8fr)_minmax(0,1.7fr)]">
                {/* Total Selected */}
                <div className="relative overflow-hidden rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/[0.10] via-zinc-900 to-zinc-950 p-5">
                  <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-amber-400/[0.06] blur-2xl" />

                  <div className="relative">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
                          Total Selected
                        </p>

                        <p className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                          {totalSelected}
                          {maxSelections !== null
                            ? ` / ${maxSelections}`
                            : ""}
                        </p>
                      </div>

                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-400/10">
                        <Check
                          size={19}
                          className="text-amber-300"
                        />
                      </div>
                    </div>

                    <div className="mt-4 h-px bg-white/10" />

                    <p className="mt-3 text-xs leading-5 text-zinc-500">
                      Photos selected across all categories
                    </p>

                    {maxSelections !== null && (
                      <p className="mt-1 text-xs font-medium leading-5 text-amber-300/80">
                        Choose up to {maxSelections} photos for your final selection.
                      </p>
                    )}
                  </div>
                </div>

                {/* Category Breakdown */}
                <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        Category Breakdown
                      </p>

                      <p className="mt-1 text-xs text-zinc-500">
                        Your selections by category
                      </p>
                    </div>

                    {/* Category Count */}
                    <div className="relative flex min-w-[68px] flex-col items-center justify-center rounded-xl border border-white/10 bg-black/40 px-3 py-2">
                      <div className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400/10 text-amber-300">
                        <Check size={10} strokeWidth={2.5} />
                      </div>

                      <span className="text-lg font-semibold leading-5 text-white">
                        {adjustedSelectionSummary.length}
                      </span>

                      <span className="mt-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-zinc-500">
                        Categories
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {adjustedSelectionSummary.map(
                      (category) => (
                        <div
                          key={
                            category.folderId
                          }
                          className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/40 px-3.5 py-3"
                        >
                          <span className="min-w-0 truncate text-xs font-medium text-zinc-400">
                            {category.folderName}
                          </span>

                          <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-zinc-900 px-2 text-xs font-semibold text-white">
                            {
                              category.selectedCount
                            }
                          </span>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="border-t border-white/10 bg-black/30 p-4 sm:p-5">
                <div className="grid gap-2 sm:grid-cols-3">
                  {/* Show Selected */}
                  <button
                    onClick={() =>
                      setShowSelectedOnly(
                        (prev) => !prev,
                      )
                    }
                    className={`group flex min-h-[58px] items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-200 ${showSelectedOnly
                      ? "border-white bg-white text-black shadow-lg shadow-white/5"
                      : "border-white/10 bg-zinc-900/60 text-zinc-200 hover:border-white/20 hover:bg-zinc-900"
                      }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-semibold ${showSelectedOnly
                          ? "text-black"
                          : "text-zinc-200"
                          }`}
                      >
                        {showSelectedOnly
                          ? "Show All Photos"
                          : "Show Selected"}
                      </p>

                      <p
                        className={`mt-0.5 text-[10px] ${showSelectedOnly
                          ? "text-zinc-600"
                          : "text-zinc-500"
                          }`}
                      >
                        {showSelectedOnly
                          ? "View the complete gallery"
                          : "View only your picks"}
                      </p>
                    </div>

                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs ${showSelectedOnly
                        ? "bg-black/10 text-black"
                        : "bg-white/5 text-zinc-400"
                        }`}
                    >
                      {showSelectedOnly ? "◉" : "○"}
                    </span>
                  </button>

                  {/* Selection Count in This Category */}
                  <div
                    className={`flex min-h-[58px] items-center justify-between gap-3 rounded-xl border px-4 py-3 ${maxSelections !== null
                      ? "border-amber-500/20 bg-amber-500/[0.06]"
                      : "border-white/10 bg-zinc-900/60"
                      }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-200">
                        Selection Count in This Category
                      </p>

                      <p className="mt-0.5 text-[10px] text-zinc-500">
                        Photos selected in this category
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${maxSelections !== null
                        ? "border-amber-500/20 bg-amber-500/10 text-amber-300"
                        : "border-white/10 bg-white/5 text-zinc-200"
                        }`}
                    >
                      {selectedImages.length}
                    </span>
                  </div>

                  {/* Commented */}
                  <button
                    onClick={() =>
                      setShowCommentedOnly(
                        (prev) => !prev,
                      )
                    }
                    className={`group flex min-h-[58px] items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-200 ${showCommentedOnly
                      ? "border-white bg-white text-black shadow-lg shadow-white/5"
                      : "border-white/10 bg-zinc-900/60 text-zinc-200 hover:border-white/20 hover:bg-zinc-900"
                      }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-semibold ${showCommentedOnly
                          ? "text-black"
                          : "text-zinc-200"
                          }`}
                      >
                        {showCommentedOnly
                          ? "Show All Photos"
                          : "Commented"}
                      </p>

                      <p
                        className={`mt-0.5 text-[10px] ${showCommentedOnly
                          ? "text-zinc-600"
                          : "text-zinc-500"
                          }`}
                      >
                        {showCommentedOnly
                          ? "View the complete gallery"
                          : "View photos with comments"}
                      </p>
                    </div>

                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs ${showCommentedOnly
                        ? "bg-black/10 text-black"
                        : "bg-white/5 text-zinc-400"
                        }`}
                    >
                      {showCommentedOnly ? "●" : "○"}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAlbumPreview(true)}
                  disabled={selectedAlbumImages.length === 0}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/25 bg-amber-400/10 px-4 py-3.5 text-sm font-semibold text-amber-200 transition hover:border-amber-400/50 hover:bg-amber-400/15 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <BookOpen size={17} />
                  View Selected Photos as Album
                  <span className="text-xs text-amber-200/60">
                    ({selectedAlbumImages.length})
                  </span>
                </button>

                {/* Submit Selection */}
                {hasUnsavedChanges && (
                  <button
                    onClick={() => {
                      setSaveError(false);
                      setShowConfirmModal(
                        true,
                      );
                    }}
                    className="mt-3 hidden w-full items-center justify-center rounded-xl bg-white px-4 py-3.5 text-sm font-semibold text-black transition-all duration-200 hover:-translate-y-0.5 hover:opacity-90 hover:shadow-xl md:flex"
                  >
                    {isSaving
                      ? "Saving..."
                      : "Submit Selection"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================
          MOBILE COMPACT ACTION BAR
          ONLY THIS SMALL BAR IS FIXED.
          ===================================================== */}

      {showMobileActionBar && (
        <div className="fixed inset-x-0 top-0 z-[80] border-b border-zinc-800 bg-black px-3 py-3 shadow-2xl md:hidden">
          <div className="mx-auto flex w-full max-w-md flex-col gap-2.5">
            {/* Folder + Status */}
            <div className="min-w-0">
              <p className="truncate text-[11px] leading-4 text-zinc-500">
                {folderName}
              </p>

              <p
                className={`text-sm font-semibold leading-5 ${isCompleted
                  ? "text-green-300"
                  : "text-amber-300"
                  }`}
              >
                {isCompleted
                  ? "Selection Complete"
                  : "Selection in Progress"}
              </p>
            </div>

            {/* Category Action */}
            {isCompleted ? (
              <button
                onClick={handleReopenCategory}
                disabled={isReopening}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-black shadow-lg transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Unlock size={15} />

                {isReopening
                  ? "Opening..."
                  : "Select Photos Again"}
              </button>
            ) : (
              <button
                onClick={handleCompleteCategory}
                disabled={
                  isCompleting ||
                  isSaving
                }
                className="flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-black shadow-lg transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Check size={15} />

                {isCompleting
                  ? "Completing..."
                  : "Complete Category"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* =====================================================
          GALLERY
          ===================================================== */}

      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-2 px-2 py-4 sm:grid-cols-3 md:gap-3 xl:grid-cols-5">
        {visibleImages.map(
          (image) => {
            const isSelected =
              selectedImages.includes(
                image.id,
              );

            return (
              <div
                key={image.id}
                onClick={() =>
                  setActiveImage(
                    image.id,
                  )
                }
                className={`group relative cursor-pointer overflow-hidden rounded-2xl border transition ${isSelected
                  ? "border-white"
                  : "border-zinc-800"
                  }`}
              >
                <div className="relative aspect-[3/4] overflow-hidden">
                  <Image
                    src={image.thumbnailUrl}
                    alt="Wedding"
                    fill
                    unoptimized
                    className="object-cover transition duration-300 group-hover:scale-105"
                  />
                </div>

                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

                {/* Select */}
                <button
                  disabled={
                    isCompleted
                  }
                  onClick={(e) => {
                    e.stopPropagation();

                    toggleSelect(
                      image.id,
                    );
                  }}
                  className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${isCompleted
                    ? "cursor-not-allowed bg-black/70 text-zinc-500"
                    : isSelected
                      ? "bg-white text-black"
                      : "bg-black/60 text-white backdrop-blur"
                    }`}
                >
                  {isCompleted ? (
                    <Lock
                      size={13}
                    />
                  ) : isSelected ? (
                    getSelectionNumber(
                      image.id,
                    )
                  ) : (
                    "+"
                  )}
                </button>

                <div className="absolute bottom-0 left-0 right-0 p-3">
                  <p className="truncate text-sm text-zinc-200">
                    {image.fileName ||
                      "Untitled"}
                  </p>

                  <textarea
                    disabled={
                      isCompleted
                    }
                    placeholder={
                      isCompleted
                        ? "Comments locked"
                        : "Add comment..."
                    }
                    value={
                      comments[
                      image.id
                      ] || ""
                    }
                    onClick={(e) =>
                      e.stopPropagation()
                    }
                    onChange={(e) => {
                      updateComment(
                        image.id,
                        e.target.value,
                      );
                    }}
                    className={`mt-2 w-full rounded-lg border px-3 py-2 text-xs text-white outline-none backdrop-blur placeholder:text-zinc-500 ${isCompleted
                      ? "cursor-not-allowed border-zinc-800 bg-black/60 text-zinc-500"
                      : "border-zinc-700 bg-black/40"
                      }`}
                  />
                </div>
              </div>
            );
          },
        )}
      </div>

      <div
        ref={loaderRef}
        className="flex justify-center py-10"
      >
        {visibleCount <
          filteredImages.length && (
            <p className="text-sm text-zinc-500">
              Loading more photos...
            </p>
          )}
      </div>

      {/* =====================================================
          MOBILE SAVE BAR
          ===================================================== */}

      {hasUnsavedChanges && (
        <div className="fixed inset-x-0 bottom-0 z-[90] border-t border-zinc-800 bg-black/90 p-4 backdrop-blur md:hidden">
          <button
            onClick={() => {
              setSaveError(false);

              setShowConfirmModal(
                true,
              );
            }}
            className="flex w-full items-center justify-center rounded-2xl bg-white px-5 py-4 text-sm font-semibold text-black shadow-2xl"
          >
            {isSaving
              ? "Saving..."
              : `Save ${selectedImages.length} Selected Photos`}
          </button>
        </div>
      )}

      {/* =====================================================
          SAVE CONFIRMATION MODAL
          ===================================================== */}

      {showConfirmModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-5 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-zinc-800 bg-zinc-900 p-6">
            <h2 className="text-2xl font-bold text-white">
              Save Selections?
            </h2>

            <p className="mt-3 text-sm leading-6 text-zinc-400">
              You selected{" "}
              <span className="font-semibold text-white">
                {
                  selectedImages.length
                }
              </span>{" "}
              photos.
              <br />
              Your selections will be saved permanently.
            </p>

            {saveError && (
              <p className="mt-3 text-sm text-red-400">
                Could not save your selections. Please try again.
              </p>
            )}

            <div className="mt-6 flex gap-3">
              <button
                disabled={
                  isSaving
                }
                onClick={() => {
                  setSaveError(
                    false,
                  );

                  setShowConfirmModal(
                    false,
                  );
                }}
                className="flex-1 rounded-2xl border border-zinc-700 px-4 py-3 text-sm font-medium text-white transition hover:bg-zinc-800"
              >
                Cancel
              </button>

              <button
                onClick={
                  handleConfirmSave
                }
                disabled={
                  isSaving
                }
                className="flex-1 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-black transition hover:opacity-90 disabled:opacity-50"
              >
                {isSaving
                  ? "Saving..."
                  : "Confirm Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          LIMIT WARNING
          ===================================================== */}

      {showLimitWarning && (
        <div className="fixed inset-x-0 top-4 z-[200] flex justify-center px-4">
          <div className="w-full max-w-md rounded-2xl border border-red-500/30 bg-red-500/10 p-4 shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-top-3 duration-300">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-500/20 text-xl">
                ⚠️
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-red-300 sm:text-base">
                  Selection Limit Reached
                </h3>

                <p className="mt-1 text-xs leading-5 text-zinc-200 sm:text-sm">
                  You have reached the maximum selection limit.
                  <br />
                  You can select only{" "}
                  <span className="font-bold text-white">
                    {maxSelections}
                  </span>{" "}
                  photos.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          SUCCESS TOAST
          ===================================================== */}

      {showSuccessToast && (
        <div className="fixed bottom-24 left-1/2 z-[150] w-[90%] max-w-sm -translate-x-1/2 md:bottom-5 md:left-auto md:right-5 md:translate-x-0">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 px-5 py-4 shadow-2xl backdrop-blur">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-500/15 text-green-400">
                ✓
              </div>

              <div className="flex-1">
                <h3 className="text-sm font-semibold text-white">
                  Selections Saved
                </h3>

                <p className="mt-1 text-xs leading-5 text-zinc-400">
                  {
                    selectedImages.length
                  }{" "}
                  photos saved successfully.
                </p>
              </div>

              <button
                onClick={() =>
                  setShowSuccessToast(
                    false,
                  )
                }
                className="text-sm text-zinc-500 transition hover:text-white"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          LEAVE MODAL
          ===================================================== */}

      {showLeaveModal && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center bg-black/80 p-5 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-zinc-800 bg-zinc-900 p-6">
            <h2 className="text-2xl font-bold text-white">
              Unsaved Changes
            </h2>

            <p className="mt-3 text-sm leading-6 text-zinc-400">
              You have unsaved photo selections.
              <br />
              Are you sure you want to leave this page?
            </p>

            {saveError && (
              <p className="mt-3 text-sm text-red-400">
                Could not save your selections. Please try again or stay on this page.
              </p>
            )}

            <div className="mt-6 flex gap-3">
              <button
                disabled={
                  isSaving
                }
                onClick={
                  handleStayHere
                }
                className="flex-1 rounded-2xl border border-zinc-700 px-4 py-3 text-sm font-medium text-white transition hover:bg-zinc-800"
              >
                Stay Here
              </button>

              <button
                disabled={
                  isSaving
                }
                onClick={
                  handleLeavePage
                }
                className="flex-1 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-black transition hover:opacity-90 disabled:opacity-50"
              >
                {isSaving
                  ? "Saving..."
                  : "Leave Page"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          LIGHTBOX
          ===================================================== */}

      {activeImage !==
        null &&
        currentImage && (
          <div
            className="fixed inset-0 z-[100] overflow-hidden bg-black"
            onTouchStart={
              handleTouchStart
            }
            onTouchMove={
              handleTouchMove
            }
            onTouchEnd={
              handleTouchEnd
            }
            onClick={handleTap}
          >
            {/* Top Overlay */}
            <div className="absolute left-0 right-0 top-0 z-20 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent px-4 py-4">
              <div>
                <p className="max-w-[220px] truncate text-sm font-medium text-white">
                  {currentImage.fileName ||
                    "Untitled"}
                </p>

                <p className="text-xs text-zinc-400">
                  {selectedImages.includes(
                    currentImage.id,
                  )
                    ? "Selected"
                    : "Not Selected"}
                </p>
              </div>

              <button
                onClick={() =>
                  setActiveImage(
                    null,
                  )
                }
                className="rounded-full bg-white/90 px-4 py-2 text-sm font-medium text-black"
              >
                Close
              </button>
            </div>

            {/* Image */}
            <div className="relative flex h-full items-center justify-center">
              <div
                className="relative h-[78vh] w-full transition-all duration-300 ease-out"
                style={{
                  transform: `
                    translateX(
                      ${slideDirection ===
                      "left"
                      ? "-40px"
                      : slideDirection ===
                        "right"
                        ? "40px"
                        : "0px"
                    }
                    )
                    scale(${zoom})
                  `,
                  opacity:
                    slideDirection
                      ? 0.4
                      : 1,
                }}
              >
                <Image
                  src={
                    currentImage.imageUrl
                  }
                  alt="Preview"
                  fill
                  priority
                  unoptimized
                  className="select-none object-contain"
                  draggable={false}
                />
              </div>
            </div>

            {/* Left */}
            <button
              onClick={
                goPrevious
              }
              className="absolute left-3 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-black/50 px-4 py-3 text-white backdrop-blur md:block"
            >
              ←
            </button>

            {/* Right */}
            <button
              onClick={goNext}
              className="absolute right-3 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-black/50 px-4 py-3 text-white backdrop-blur md:block"
            >
              →
            </button>

            {/* Bottom */}
            <div className="absolute bottom-0 left-0 right-0 z-20 bg-gradient-to-t from-black via-black/90 to-transparent px-4 pb-5 pt-10">
              <div className="flex items-center gap-3">
                <textarea
                  disabled={
                    isCompleted
                  }
                  placeholder={
                    isCompleted
                      ? "Comments locked"
                      : "Add comment..."
                  }
                  value={
                    comments[
                    currentImage.id
                    ] || ""
                  }
                  onChange={(e) => {
                    if (
                      isCompleted
                    ) {
                      return;
                    }

                    const value =
                      e.target.value;

                    updateComment(
                      currentImage.id,
                      value,
                    );

                    if (
                      commentDebounceRef.current
                    ) {
                      clearTimeout(
                        commentDebounceRef.current,
                      );
                    }

                    commentDebounceRef.current =
                      setTimeout(() => {
                        console.log(
                          "Autosaving...",
                        );
                      }, 800);
                  }}
                  className={`max-h-28 min-h-[52px] flex-1 resize-none rounded-2xl border px-4 py-3 text-sm text-white outline-none backdrop-blur placeholder:text-zinc-500 ${isCompleted
                    ? "cursor-not-allowed border-zinc-800 bg-zinc-900/80 text-zinc-500"
                    : "border-zinc-700 bg-zinc-900/80"
                    }`}
                />

                <button
                  disabled={
                    isCompleted
                  }
                  onClick={() =>
                    toggleSelect(
                      currentImage.id,
                    )
                  }
                  className={`flex h-[52px] min-w-[52px] items-center justify-center rounded-2xl text-sm font-bold transition ${isCompleted
                    ? "cursor-not-allowed bg-zinc-800 text-zinc-500"
                    : selectedImages.includes(
                      currentImage.id,
                    )
                      ? "bg-white text-black"
                      : "bg-zinc-800 text-white"
                    }`}
                >
                  {isCompleted ? (
                    <Lock
                      size={17}
                    />
                  ) : selectedImages.includes(
                    currentImage.id,
                  ) ? (
                    getSelectionNumber(
                      currentImage.id,
                    )
                  ) : (
                    "+"
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* =====================================================
          LEFT BOTTOM STATS
          ===================================================== */}

      <div
        className={`fixed left-4 z-[200] ${activeImage !==
          null &&
          currentImage
          ? "bottom-24"
          : hasUnsavedChanges
            ? "bottom-20 md:bottom-4"
            : "bottom-4"
          }`}
      >
        <div className="flex items-center gap-2 rounded-2xl border border-zinc-800 bg-black/80 px-2 py-1 text-xs text-white backdrop-blur-md shadow-lg">
          <div className="flex items-center gap-1">
            <span className="text-zinc-400">
              Selected:
            </span>

            <span className="font-semibold text-white">
              {selectedImages.length} / {images.length}
            </span>
          </div>

          <span className="text-zinc-600">
            /
          </span>

          <div className="flex items-center gap-1">
            <span className="text-zinc-400">
              Total:
            </span>

            <span className="font-semibold text-white">
              {totalSelected}
              {maxSelections !== null
                ? ` / ${maxSelections}`
                : ""}
            </span>
          </div>
        </div>
      </div>

      {/* =====================================================
          PICKNNOVATE FOOTER
          ===================================================== */}

      <div className="border-t border-white/10 bg-black px-5 py-10 sm:py-12">
        <div className="flex flex-col items-center justify-center">
          <p className="text-[9px] font-medium uppercase tracking-[0.4em] text-zinc-600">
            Powered by
          </p>

          {superAdminLogoUrl && (
            <img
              src={superAdminLogoUrl}
              alt="Picknnovate"
              width={140}
              height={140}
              loading="eager"
              className="h-28 w-28 object-contain opacity-90 sm:h-32 sm:w-32"
            />
          )}
        </div>
      </div>

      {showAlbumPreview && (
        <SelectedAlbumPreview
          images={selectedAlbumImages}
          onClose={() => setShowAlbumPreview(false)}
        />
      )}

    </div>
  );
}