"use client";

import { useEffect, useRef } from "react";
import { ExternalLink, RotateCw } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import type { ScriptureFace } from "@/components/font-size";
import type { Gloss } from "@/lib/chapter";
import { cn } from "@/lib/utils";

const sourceLabel = {
  jmdict: "JMdict",
  jmnedict: "JMnedict",
  note: "Study note",
} as const;

export type ActiveGloss = {
  anchor: HTMLElement;
  glossKey: string;
  ruby?: string;
};

export function GlossPopover({
  active,
  gloss,
  loading,
  error,
  fontFace,
  onRetry,
  onClose,
}: {
  active: ActiveGloss | null;
  gloss?: Gloss;
  loading: boolean;
  error: boolean;
  fontFace: ScriptureFace;
  onRetry: () => void;
  onClose: () => void;
}) {
  const lastAnchorRef = useRef<HTMLElement | null>(null);
  if (active?.anchor) {
    lastAnchorRef.current = active.anchor;
  }

  // Mirror Base UI's data-popup-open attribute on the delegated trigger element
  // so active word styling stays identical without mounting 500+ PopoverTriggers.
  useEffect(() => {
    const el = active?.anchor;
    if (!el) return;
    el.setAttribute("data-popup-open", "");
    el.setAttribute("aria-expanded", "true");
    return () => {
      el.removeAttribute("data-popup-open");
      el.removeAttribute("aria-expanded");
    };
  }, [active]);

  return (
    <Popover
      open={Boolean(active)}
      onOpenChange={(open, eventDetails) => {
        if (open) return;
        // Let delegated click on a gloss token handle toggling or switching tokens
        // cleanly without closing on pointerdown and reopening on click.
        if (eventDetails.reason === "outside-press") {
          const target = eventDetails.event?.target;
          if (
            target instanceof Element &&
            target.closest(".gloss-token[data-g]")
          ) {
            return;
          }
        }
        onClose();
      }}
    >
      <PopoverContent
        anchor={active?.anchor}
        finalFocus={(closeType) =>
          closeType === "keyboard" ? lastAnchorRef.current : false
        }
        className="w-[min(23rem,calc(100vw-1.5rem))] gap-3.5 p-4 shadow-lg"
        align="start"
        sideOffset={8}
      >
        {gloss ? (
          <GlossCard gloss={gloss} ruby={active?.ruby} fontFace={fontFace} />
        ) : error ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Could not load dictionary entry.
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
            >
              <RotateCw className="size-3" aria-hidden />
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="text-sm text-muted-foreground">Loading gloss…</p>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

function GlossCard({
  gloss,
  ruby,
  fontFace,
}: {
  gloss: Gloss;
  ruby?: string;
  fontFace: ScriptureFace;
}) {
  const japaneseFont = fontFace === "sans" ? "scripture-sans" : "font-serif";
  const query = encodeURIComponent(gloss.jisho);
  const isNote = gloss.source === "note";

  return (
    <>
      <PopoverHeader className="gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[0.7rem] font-medium text-muted-foreground">
            {gloss.pos}
          </span>
          <span
            className={cn(
              "rounded-md px-1.5 py-0.5 text-[0.7rem] font-medium",
              isNote
                ? "bg-note-surface text-note"
                : "bg-secondary text-secondary-foreground",
            )}
          >
            {sourceLabel[gloss.source]}
            {isNote ? <span lang="ja"> · 文語の注</span> : null}
          </span>
        </div>

        <div className="flex items-baseline gap-2.5 pt-0.5">
          <PopoverTitle
            className={cn(japaneseFont, "text-2xl leading-tight font-medium")}
            lang="ja"
          >
            {gloss.lemma}
          </PopoverTitle>
          {gloss.reading && gloss.reading !== gloss.lemma ? (
            <PopoverDescription
              className={cn(japaneseFont, "text-base text-foreground/75")}
              lang="ja"
            >
              {gloss.reading}
            </PopoverDescription>
          ) : null}
        </div>

        {ruby && ruby !== gloss.reading ? (
          <p className="text-xs text-muted-foreground">
            Reading here:{" "}
            <span className={cn(japaneseFont, "text-foreground/85")} lang="ja">
              {ruby}
            </span>
          </p>
        ) : null}
      </PopoverHeader>

      {gloss.senses.length > 1 ? (
        <ol className="list-decimal space-y-1 pl-4 text-sm leading-relaxed text-foreground/95 marker:text-muted-foreground">
          {gloss.senses.map((sense) => (
            <li key={sense}>{sense}</li>
          ))}
        </ol>
      ) : (
        <p className="text-sm leading-relaxed text-foreground/95">
          {gloss.senses[0]}
        </p>
      )}

      {gloss.note ? (
        <p className="rounded-md border border-border/70 bg-muted/55 px-2.5 py-2 text-xs leading-relaxed text-muted-foreground">
          {gloss.note}
        </p>
      ) : null}

      <div className="border-t border-border/70 pt-2.5">
        <a
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary underline-offset-4 hover:underline"
          href={`https://jisho.org/search/${query}`}
          target="_blank"
          rel="noreferrer"
        >
          <span>Open &ldquo;{gloss.jisho}&rdquo; on Jisho</span>
          <ExternalLink className="size-3" aria-hidden />
        </a>
      </div>
    </>
  );
}
