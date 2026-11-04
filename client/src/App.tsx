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
import AdminCommunity from "./pages/AdminCommunity";
import AdminCollection from "./pages/AdminCollection";
import AdminStats from "./pages/AdminStats";
import AdminSecurity from "./pages/AdminSecurity";
import Playlist from "./pages/Playlist";
import { AnnouncementsPage, ChannelsPage, FeaturedPage, PlaylistsPage, SearchPage } from "./pages/PublicPages";
import CommunityPage from "./pages/Community";
import CollectionPage from "./pages/Collection";
import CollectionProfile from "./pages/CollectionProfile";
import Replays from "./pages/Replays";
import Watch from "./pages/Watch";

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/a-la-une"} component={FeaturedPage} />
      <Route path={"/annonces"} component={AnnouncementsPage} />
      <Route path={"/rediffusions"} component={Replays} />
      <Route path={"/playlists"} component={PlaylistsPage} />
      <Route path={"/collection"} component={CollectionPage} />
      <Route path={"/collection/profil"} component={CollectionProfile} />
      <Route path={"/mes-chaines"} component={ChannelsPage} />
      <Route path={"/communaute"} component={CommunityPage} />
      <Route path={"/recherche"} component={SearchPage} />
      <Route path={"/watch/:slug"} component={Watch} />
      <Route path={"/playlist/:slug"} component={Playlist} />
      <Route path={"/admin"} component={Admin} />
      <Route path={"/admin/login"} component={AdminLogin} />
      <Route path={"/admin/playlists"} component={AdminPlaylists} />
      <Route path={"/admin/annonces"} component={AdminAnnouncements} />
      <Route path={"/admin/communaute"} component={AdminCommunity} />
      <Route path={"/admin/collection"} component={AdminCollection} />
      <Route path={"/admin/stats"} component={AdminStats} />
      <Route path={"/admin/securite"} component={AdminSecurity} />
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
