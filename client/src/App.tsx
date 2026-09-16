import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Admin from "./pages/Admin";
import AdminAnnouncements from "./pages/AdminAnnouncements";
import AdminLogin from "./pages/AdminLogin";
import AdminPlaylists from "./pages/AdminPlaylists";
import Playlist from "./pages/Playlist";
import { AnnouncementsPage, ChannelsPage, FeaturedPage, PlaylistsPage, SearchPage } from "./pages/PublicPages";
import Replays from "./pages/Replays";
import Watch from "./pages/Watch";
import Application from "./pages/Application";

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/a-la-une"} component={FeaturedPage} />
      <Route path={"/annonces"} component={AnnouncementsPage} />
      <Route path={"/rediffusions"} component={Replays} />
      <Route path={"/playlists"} component={PlaylistsPage} />
      <Route path={"/mes-chaines"} component={ChannelsPage} />
      <Route path={"/recherche"} component={SearchPage} />
      <Route path={"/application"} component={Application} />
      <Route path={"/watch/:slug"} component={Watch} />
      <Route path={"/playlist/:slug"} component={Playlist} />
      <Route path={"/admin"} component={Admin} />
      <Route path={"/admin/login"} component={AdminLogin} />
      <Route path={"/admin/playlists"} component={AdminPlaylists} />
      <Route path={"/admin/annonces"} component={AdminAnnouncements} />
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
        defaultTheme="dark"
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
