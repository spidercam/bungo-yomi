"use client";

import { ALargeSmall } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { translations, type Translation } from "@/lib/chapter";
import { cn } from "@/lib/utils";

export const SCRIPTURE_SIZES = [
  "1.375rem",
  "1.625rem",
  "1.9375rem",
  "2.25rem",
] as const;

export const ENGLISH_SIZES = [
  "0.975rem",
  "1.0625rem",
  "1.1875rem",
  "1.3125rem",
] as const;

export const DEFAULT_SCRIPTURE_STEP = 0;

export type ScriptureFace = "serif" | "sans";

export function FontSettings({
  translation,
  onTranslation,
  hasStudyAids,
  hasFurigana,
  hasEditions,
  step,
  onStep,
  face,
  onFace,
  showFurigana,
  onToggleFurigana,
  showGlossHints,
  onToggleGlossHints,
}: {
  translation: Translation;
  onTranslation: (translation: Translation) => void;
  hasStudyAids: boolean;
  hasFurigana: boolean;
  hasEditions: boolean;
  step: number;
  onStep: (step: number) => void;
  face: ScriptureFace;
  onFace: (face: ScriptureFace) => void;
  showFurigana: boolean;
  onToggleFurigana: () => void;
  showGlossHints: boolean;
  onToggleGlossHints: () => void;
}) {
  const atMin = step <= 0;
  const atMax = step >= SCRIPTURE_SIZES.length - 1;

  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          buttonVariants({ variant: "outline", size: "icon" }),
          "size-8.5",
        )}
        aria-label="Reading and typography settings"
      >
        <ALargeSmall />
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="max-h-[var(--available-height)] w-76 gap-4 overflow-y-auto p-4">
        <label>
          <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            English translation
          </span>
          <select
            className="mt-2 w-full rounded-md border bg-background p-2 text-sm"
            value={translation}
            onChange={(event) => onTranslation(event.target.value as Translation)}
          >
            {Object.entries(translations).map(([id, name]) => (
              <option key={id} value={id}>{name} ({id})</option>
            ))}
          </select>
        </label>
        <div>
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Text Size
            </p>
            <span className="text-xs text-muted-foreground tabular-nums">
              {step + 1} / {SCRIPTURE_SIZES.length}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="px-2.5"
              aria-label="Decrease text size"
              disabled={atMin}
              onClick={() => onStep(step - 1)}
            >
              <span aria-hidden className="text-xs leading-none">
                A−
              </span>
            </Button>
            <div className="flex flex-1 justify-center gap-2" aria-hidden>
              {SCRIPTURE_SIZES.map((_, index) => (
                <button
                  key={index}
                  type="button"
                  tabIndex={-1}
                  onClick={() => onStep(index)}
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    index === step
                      ? "w-5 bg-primary"
                      : "w-1.5 bg-border hover:bg-muted-foreground/50",
                  )}
                />
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              className="px-2.5"
              aria-label="Increase text size"
              disabled={atMax}
              onClick={() => onStep(step + 1)}
            >
              <span aria-hidden className="text-base leading-none">
                A+
              </span>
            </Button>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Typeface
          </p>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-muted p-0.5">
            <Button
              size="sm"
              className="h-auto py-2"
              variant={face === "serif" ? "default" : "ghost"}
              aria-pressed={face === "serif"}
              onClick={() => onFace("serif")}
            >
              <span className="font-serif">Serif</span>
            </Button>
            <Button
              size="sm"
              className="h-auto py-2"
              variant={face === "sans" ? "default" : "ghost"}
              aria-pressed={face === "sans"}
              onClick={() => onFace("sans")}
            >
              <span className="font-sans">Sans</span>
            </Button>
          </div>
          <p className="mt-1.5 text-[0.72rem] leading-relaxed text-muted-foreground">
            Furifont for Japanese paired with book serif/sans for English.
          </p>
        </div>

        {hasStudyAids && <div className="space-y-2 border-t border-border/80 pt-3">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Study Aids
          </p>
          {hasFurigana && (
            <SettingToggleRow
              label="Furigana readings"
              description="Show modern kana above kanji"
              checked={showFurigana}
              onToggle={onToggleFurigana}
            />
          )}
          <SettingToggleRow
            label="Gloss underlines"
            description="Mark words with English glosses"
            checked={showGlossHints}
            onToggle={onToggleGlossHints}
          />
        </div>}

        <div className="border-t border-border/80 pt-2.5 text-[0.7rem] leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground/80">Shortcuts:</span>{" "}
          <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.65rem]">
            J
          </kbd>
          /
          <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.65rem]">
            K
          </kbd>{" "}
          verse ·{" "}
          <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.65rem]">
            P
          </kbd>{" "}
          English{hasFurigana && <> ·{" "}
          <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.65rem]">
            F
          </kbd>{" "}
          furigana</>}{hasEditions && <> ·{" "}
          <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.65rem]">
            E
          </kbd>{" "}
          edition</>}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function SettingToggleRow({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/70"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-foreground">
          {label}
        </span>
        <span className="block text-xs text-muted-foreground">
          {description}
        </span>
      </span>
      <span
        aria-hidden
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors",
          checked
            ? "border-primary bg-primary"
            : "border-border bg-muted-foreground/20",
        )}
      >
        <span
          className={cn(
            "inline-block size-3.5 rounded-full bg-background shadow-xs transition-transform",
            checked ? "translate-x-4" : "translate-x-0.5",
          )}
        />
      </span>
    </button>
  );
}
