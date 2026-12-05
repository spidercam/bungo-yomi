"use client";

import { ALargeSmall } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "cn";

export const SCRIPTURE_SIZES = [
  "1rem",
  "1.1875rem",
  "1.4375rem",
  "1.75rem",
  "2.125rem",
  "2.5rem",
] as const;

export const DEFAULT_SCRIPTURE_STEP = 1;

export type ScriptureFace = "serif" | "sans";

export function FontSettings({
  step,
  onStep,
  face,
  onFace,
}: {
  step: number;
  onStep: (step: number) => void;
  face: ScriptureFace;
  onFace: (face: ScriptureFace) => void;
}) {
  const atMin = step <= 0;
  const atMax = step >= SCRIPTURE_SIZES.length - 1;

  return (
    <Popover>
      <PopoverTrigger
        className={cn(buttonVariants({ variant: "outline", size: "icon" }))}
        aria-label="文字の設定"
      >
        <ALargeSmall />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 gap-4 p-4">
        <div>
          <p className="text-xs text-muted-foreground">大きさ</p>
          <div className="mt-2 flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="px-2"
              aria-label="文字を小さくする"
              disabled={atMin}
              onClick={() => onStep(step - 1)}
            >
              <span aria-hidden className="text-xs leading-none">
                A−
              </span>
            </Button>
            <div className="flex flex-1 justify-center gap-1.5" aria-hidden>
              {SCRIPTURE_SIZES.map((_, index) => (
                <span
                  key={index}
                  className={cn(
                    "size-1.5 rounded-full",
                    index === step ? "bg-primary" : "bg-border",
                  )}
                />
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              className="px-2"
              aria-label="文字を大きくする"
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
          <p className="text-xs text-muted-foreground">書体</p>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-muted p-0.5">
            <Button
              size="sm"
              variant={face === "serif" ? "default" : "ghost"}
              aria-pressed={face === "serif"}
              onClick={() => onFace("serif")}
            >
              <span style={{ fontFamily: '"Furifont Serif", serif' }}>明朝</span>
            </Button>
            <Button
              size="sm"
              variant={face === "sans" ? "default" : "ghost"}
              aria-pressed={face === "sans"}
              onClick={() => onFace("sans")}
            >
              <span style={{ fontFamily: '"Furifont Sans", sans-serif' }}>
                ゴシック
              </span>
            </Button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Furifont の明朝とゴシックです。読みはページの振り仮名のままです。
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}
