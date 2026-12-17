import { lazy, Suspense, useEffect, useRef } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import LoadingLogo from "./components/LoadingLogo";
import SiteNotifications from "./components/SiteNotifications";
import { UserPreferencesProvider } from "./contexts/UserPreferencesContext";
import Home from "./pages/Home";
import { useUserPreferences } from "./contexts/UserPreferencesContext";

const Admin = lazy(() => import("./pages/Admin"));
const AdminAnnouncements = lazy(() => import("./pages/AdminAnnouncements"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminPlaylists = lazy(() => import("./pages/AdminPlaylists"));
const AdminCommunity = lazy(() => import("./pages/AdminCommunity"));
const AdminCollection = lazy(() => import("./pages/AdminCollection"));
const AdminStats = lazy(() => import("./pages/AdminStats"));
const AdminSecurity = lazy(() => import("./pages/AdminSecurity"));
const Playlist = lazy(() => import("./pages/Playlist"));
const FeaturedPage = lazy(() => import("./pages/PublicPages").then(module => ({ default: module.FeaturedPage })));
const AnnouncementsPage = lazy(() => import("./pages/PublicPages").then(module => ({ default: module.AnnouncementsPage })));
const ChannelsPage = lazy(() => import("./pages/PublicPages").then(module => ({ default: module.ChannelsPage })));
const PlaylistsPage = lazy(() => import("./pages/PublicPages").then(module => ({ default: module.PlaylistsPage })));
const SearchPage = lazy(() => import("./pages/PublicPages").then(module => ({ default: module.SearchPage })));
const CommunityPage = lazy(() => import("./pages/Community"));
const CollectionPage = lazy(() => import("./pages/Collection"));
const CollectionProfile = lazy(() => import("./pages/CollectionProfile"));
const Replays = lazy(() => import("./pages/Replays"));
const Watch = lazy(() => import("./pages/Watch"));
const AdvancedSettingsPage = lazy(() => import("./pages/AdvancedSettingsPage"));

function LoadingRoute() {
  return <LoadingLogo label="Chargement de la page…" fullScreen />;
}

function Router() {
  const [location, setLocation] = useLocation();
  const preferences = useUserPreferences();
  const startupRedirectDone = useRef(false);
  useEffect(() => {
    if (!startupRedirectDone.current && location === "/" && preferences.startPage !== "home") {
      startupRedirectDone.current = true;
      setLocation({ replays: "/rediffusions", collection: "/collection", community: "/communaute" }[preferences.startPage]);
      return;
    }
    startupRedirectDone.current = true;
    if (preferences.scrollToTopOnNavigation) window.scrollTo({ top: 0, behavior: preferences.reducedMotion ? "auto" : "smooth" });
  }, [location, preferences.reducedMotion, preferences.scrollToTopOnNavigation, preferences.startPage, setLocation]);
  return (
    <Suspense fallback={<LoadingRoute />}>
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
        <Route path={"/parametres-avances"} component={AdvancedSettingsPage} />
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
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <UserPreferencesProvider>
          <TooltipProvider>
            <Toaster />
            <SiteNotifications />
            <Router />
          </TooltipProvider>
        </UserPreferencesProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
