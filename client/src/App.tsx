import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import DashboardLayout from "./components/DashboardLayout";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import AlertsPage from "./pages/AlertsPage";
import Home from "./pages/Home";
import IncidentsPage from "./pages/IncidentsPage";
import PublicStatusPage from "./pages/PublicStatusPage";
import ServicesPage from "./pages/ServicesPage";
import SettingsPage from "./pages/SettingsPage";
import StatusPagesPage from "./pages/StatusPagesPage";

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path="/status/:slug">{params => <PublicStatusPage slug={params.slug} />}</Route>
      <Route path="/"><DashboardLayout><Home /></DashboardLayout></Route>
      <Route path="/services"><DashboardLayout><ServicesPage /></DashboardLayout></Route>
      <Route path="/alerts"><DashboardLayout><AlertsPage /></DashboardLayout></Route>
      <Route path="/incidents"><DashboardLayout><IncidentsPage /></DashboardLayout></Route>
      <Route path="/status-pages"><DashboardLayout><StatusPagesPage /></DashboardLayout></Route>
      <Route path="/settings"><DashboardLayout><SettingsPage /></DashboardLayout></Route>
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="light"
        // switchable
      >
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
