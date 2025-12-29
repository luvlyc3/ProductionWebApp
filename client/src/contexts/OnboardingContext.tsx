import { createContext, useContext, ReactNode, useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";

interface OnboardingContextType {
  isActive: boolean;
  currentStep: string | null;
  isLoading: boolean;
  updateStep: (step: string) => Promise<void>;
  complete: () => Promise<void>;
  skip: () => Promise<void>;
  restart: () => Promise<void>;
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { data: status, isLoading, refetch } = trpc.onboarding.getStatus.useQuery();
  const updateStepMutation = trpc.onboarding.updateStep.useMutation();
  const completeMutation = trpc.onboarding.complete.useMutation();
  const skipMutation = trpc.onboarding.skip.useMutation();
  const restartMutation = trpc.onboarding.restart.useMutation();

  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (status && !status.completed && !status.skipped) {
      setIsActive(true);
    } else {
      setIsActive(false);
    }
  }, [status]);

  const updateStep = async (step: string) => {
    await updateStepMutation.mutateAsync({ step });
    await refetch();
  };

  const complete = async () => {
    await completeMutation.mutateAsync();
    await refetch();
    setIsActive(false);
  };

  const skip = async () => {
    await skipMutation.mutateAsync();
    await refetch();
    setIsActive(false);
  };

  const restart = async () => {
    await restartMutation.mutateAsync();
    await refetch();
    setIsActive(true);
  };

  return (
    <OnboardingContext.Provider
      value={{
        isActive,
        currentStep: status?.currentStep || null,
        isLoading,
        updateStep,
        complete,
        skip,
        restart,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error("useOnboarding must be used within OnboardingProvider");
  }
  return context;
}
