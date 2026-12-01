"use client";
import * as React from "react";
import { useState, useRef, useEffect } from "react";

export interface RowScrollableItem {
  id: string;
  title?: string;
  subtitle?: string;
  media?: {
    type: "image" | "video";
    url: string;
  };
  mapLinks?: {
    url: string;
  }[];
}
export interface RowScrollableConfig {
  showArrows?: boolean;
  hideArrowsIfNoScroll?: boolean;
  hideScrollbar?: boolean;
}
export interface RowScrollableProps {
  items: RowScrollableItem[];
  title?: string;
  className?: string;
  config?: RowScrollableConfig;
  isLoading?: boolean;
  lazyLoad?: boolean;
  lazyThreshold?: number;
  lazyRootMargin?: string;
}

import { observeLazyMount } from "../utils/lazyObserver";

function RowScrollable(props: RowScrollableProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(() => false);

  const [canScrollRight, setCanScrollRight] = useState(() => false);

  const [hasOverflow, setHasOverflow] = useState(() => false);

  const [isVisible, setIsVisible] = useState(() => false);

  function shouldMount() {
    return props.lazyLoad === false || isVisible;
  }

  function showSkeleton() {
    return !!props.isLoading || !shouldMount();
  }

  function showArrows() {
    if (props.config?.showArrows === false) return false;
    if (props.config?.hideArrowsIfNoScroll !== false && !hasOverflow)
      return false;
    return true;
  }

  function checkScroll() {
    const el = rowRef.current;
    if (el) {
      setHasOverflow(el.scrollWidth > el.clientWidth + 5);
      setCanScrollLeft(el.scrollLeft > 5);
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 5);
    }
  }

  function scroll(direction: "left" | "right") {
    const el = rowRef.current;
    if (el) {
      const scrollAmount = 300;
      el.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  }

  const [observerBox, setObserverBox] = useState(() => ({
    disconnect: null as (() => void) | null,
    row: null as any,
  }));

  useEffect(() => {
    const el = rowRef.current;
    if (el) {
      el.addEventListener("scroll", checkScroll);
      checkScroll();
      // Allow DOM to render then check
      setTimeout(() => {
        checkScroll();
      }, 150);
      if (typeof ResizeObserver !== "undefined") {
        observerBox.row = new ResizeObserver(() => checkScroll());
        observerBox.row.observe(el);
      }
    }
    window.addEventListener("resize", checkScroll);
    if (props.lazyLoad === false) {
      setIsVisible(true);
      return;
    }
    if (containerRef.current) {
      observerBox.disconnect = observeLazyMount(
        containerRef.current,
        () => {
          setIsVisible(true);
        },
        props.lazyThreshold ?? 0.1,
        props.lazyRootMargin ?? "200px"
      );
    }
  }, []);

  useEffect(() => {
    return () => {
      const el = rowRef.current;
      if (el) {
        el.removeEventListener("scroll", checkScroll);
      }
      // Guarded: Svelte 5 runs onDestroy during *server* teardown too, so an
      // unguarded window access here throws `window is not defined` and 500s any
      // SSR page that renders this component — it never reaches the listener it
      // was trying to remove, because onMount never added one.
      if (typeof window !== "undefined") {
        window.removeEventListener("resize", checkScroll);
      }
      if (observerBox.disconnect) observerBox.disconnect();
      if (observerBox.row) {
        observerBox.row.disconnect();
        observerBox.row = null;
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`cv-scrollable-container ${props.className || ""}`}
    >
      {props.title ? (
        <h3 className="cv-scrollable-title">{props.title}</h3>
      ) : null}
      <div
        className="cv-scrollable-wrapper"
        style={{
          position: "relative",
        }}
      >
        <div
          role="region"
          ref={rowRef}
          className={`cv-scrollable-row ${
            props.config?.hideScrollbar ? "cv-scrollable-hide-scrollbar" : ""
          }`}
          aria-label={props.title || "Scrollable items"}
          tabIndex={0}
        >
          {props.items?.map((item) => (
            <a
              href={item.mapLinks?.[0]?.url || undefined}
              className={`cv-scrollable-card ${
                showSkeleton() ? "cv-image-shimmer" : ""
              }`}
              key={item.id}
            >
              {!showSkeleton() ? (
                <>
                  {item.media?.url ? (
                    <div className="cv-scrollable-img-wrap">
                      {item.media?.type === "video" ? (
                        <video
                          aria-hidden="true"
                          className="cv-scrollable-img"
                          src={item.media?.url}
                          autoPlay
                          loop
                          muted
                          playsInline
                        />
                      ) : null}
                      {item.media?.type !== "video" ? (
                        <img
                          className="cv-scrollable-img"
                          src={item.media?.url}
                          alt={item.title || ""}
                        />
                      ) : null}
                    </div>
                  ) : null}
                  <div className="cv-scrollable-body">
                    {item.title ? (
                      <div className="cv-scrollable-card-title">
                        {item.title}
                      </div>
                    ) : null}
                    {item.subtitle ? (
                      <div className="cv-scrollable-card-sub">
                        {item.subtitle}
                      </div>
                    ) : null}
                  </div>
                </>
              ) : null}
            </a>
          ))}
        </div>
        {showArrows() ? (
          <div
            style={{
              display: "contents",
            }}
          >
            <button
              type="button"
              className="cv-scrollable-arrow prev"
              aria-label="Scroll left"
              disabled={!canScrollLeft}
              onClick={(event) => scroll("left")}
              style={{
                opacity: !canScrollLeft ? "0.35" : "1",
                pointerEvents: !canScrollLeft ? "none" : "auto",
              }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              type="button"
              className="cv-scrollable-arrow next"
              aria-label="Scroll right"
              disabled={!canScrollRight}
              onClick={(event) => scroll("right")}
              style={{
                opacity: !canScrollRight ? "0.35" : "1",
                pointerEvents: !canScrollRight ? "none" : "auto",
              }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default RowScrollable;
