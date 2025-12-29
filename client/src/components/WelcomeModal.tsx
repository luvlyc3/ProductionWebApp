import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Target, Calendar, TrendingUp, CheckCircle } from "lucide-react";

interface WelcomeModalProps {
  open: boolean;
  onStart: () => void;
  onSkip: () => void;
}

export function WelcomeModal({ open, onStart, onSkip }: WelcomeModalProps) {
  return (
    <Dialog open={open}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-2xl">Welcome to Goal Execution Engine!</DialogTitle>
          <DialogDescription className="text-base">
            Let's take a quick tour to help you get started with achieving your goals.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-primary/10 p-2">
              <Target className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h4 className="font-medium">Create Goals & Milestones</h4>
              <p className="text-sm text-muted-foreground">
                Break down your big goals into manageable milestones and action items
              </p>
            </div>
          </div>
          
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-primary/10 p-2">
              <Calendar className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h4 className="font-medium">Smart Scheduling</h4>
              <p className="text-sm text-muted-foreground">
                Automatically generate daily plans based on your capacity and priorities
              </p>
            </div>
          </div>
          
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-primary/10 p-2">
              <TrendingUp className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h4 className="font-medium">Track Progress</h4>
              <p className="text-sm text-muted-foreground">
                Monitor your productivity and see your accomplishments over time
              </p>
            </div>
          </div>
          
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-primary/10 p-2">
              <CheckCircle className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h4 className="font-medium">Stay Organized</h4>
              <p className="text-sm text-muted-foreground">
                Manage external events and adjust your capacity to maintain balance
              </p>
            </div>
          </div>
        </div>
        
        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onSkip}>
            Skip Tutorial
          </Button>
          <Button className="flex-1" onClick={onStart}>
            Start Tour
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
