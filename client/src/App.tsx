import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import DashboardLayout from "./components/DashboardLayout";
import Home from "./pages/Home";
import GoalInbox from "./pages/GoalInbox";
import ActiveGoals from "./pages/ActiveGoals";
import GoalDetail from "./pages/GoalDetail";
import TodayPlan from "./pages/TodayPlan";
import WeeklyPlan from "./pages/WeeklyPlan";
import Calendar from "./pages/Calendar";
import Settings from "./pages/Settings";
import Dashboard from "./pages/Dashboard";
import History from "./pages/History";

function Router() {
  return (
    <Switch>
      {/* Today's Plan - Main Dashboard */}
      <Route path="/">
        {() => (
          <DashboardLayout>
            <TodayPlan />
          </DashboardLayout>
        )}
      </Route>
      
      {/* Active Goals */}
      <Route path="/active-goals">
        {() => (
          <DashboardLayout>
            <ActiveGoals />
          </DashboardLayout>
        )}
      </Route>
      
      {/* Goal Inbox */}
      <Route path="/goal-inbox">
        {() => (
          <DashboardLayout>
            <GoalInbox />
          </DashboardLayout>
        )}
      </Route>
      
      {/* Weekly Plan */}
      <Route path="/weekly-plan">
        {() => (
          <DashboardLayout>
            <WeeklyPlan />
          </DashboardLayout>
        )}
      </Route>
      
      {/* Goal Detail */}
      <Route path="/goals/:id">
        {(params) => (
          <DashboardLayout>
            <GoalDetail goalId={parseInt(params.id)} />
          </DashboardLayout>
        )}
      </Route>
      
      {/* Calendar */}
      <Route path="/calendar">
        {() => (
          <DashboardLayout>
            <Calendar />
          </DashboardLayout>
        )}
      </Route>
      
      {/* Dashboard */}
      <Route path="/dashboard">
        {() => (
          <DashboardLayout>
            <Dashboard />
          </DashboardLayout>
        )}
      </Route>
      
      {/* History */}
      <Route path="/history">
        {() => (
          <DashboardLayout>
            <History />
          </DashboardLayout>
        )}
      </Route>
      
      {/* Settings */}
      <Route path="/settings">
        {() => (
          <DashboardLayout>
            <Settings />
          </DashboardLayout>
        )}
      </Route>
      
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
