import { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { X, ArrowRight } from "lucide-react";

interface OnboardingTooltipProps {
  title: string;
  description: string;
  step: number;
  totalSteps: number;
  position?: "top" | "bottom" | "left" | "right";
  onNext?: () => void;
  onSkip?: () => void;
  nextLabel?: string;
  children?: ReactNode;
}

export function OnboardingTooltip({
  title,
  description,
  step,
  totalSteps,
  position = "bottom",
  onNext,
  onSkip,
  nextLabel = "Next",
  children,
}: OnboardingTooltipProps) {
  const positionClasses = {
    top: "bottom-full mb-2",
    bottom: "top-full mt-2",
    left: "right-full mr-2",
    right: "left-full ml-2",
  };

  return (
    <div className="relative inline-block">
      {children}
      <Card className={`absolute ${positionClasses[position]} left-0 z-50 w-80 p-4 shadow-lg border-primary/50 bg-card`}>
        <div className="flex items-start justify-between mb-2">
          <div className="flex-1">
            <div className="text-xs text-muted-foreground mb-1">
              Step {step} of {totalSteps}
            </div>
            <h3 className="font-semibold text-sm">{title}</h3>
          </div>
          {onSkip && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0"
              onClick={onSkip}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground mb-4">{description}</p>
        <div className="flex items-center justify-between">
          <div className="flex gap-1">
            {Array.from({ length: totalSteps }).map((_, i) => (
              <div
                key={i}
                className={`h-1.5 w-1.5 rounded-full ${
                  i + 1 === step ? "bg-primary" : "bg-muted"
                }`}
              />
            ))}
          </div>
          {onNext && (
            <Button size="sm" onClick={onNext}>
              {nextLabel}
              <ArrowRight className="ml-1 h-3 w-3" />
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
