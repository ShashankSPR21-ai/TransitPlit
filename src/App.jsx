import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { isFirebaseConfigured } from "./firebase/config";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastProvider";
import ErrorBoundary from "./components/ErrorBoundary";
import Layout from "./components/Layout";
import Protected from "./components/Protected";
import { Spinner } from "./components/ui";
import AuthPage from "./pages/AuthPage";

const page = {
  Home: lazy(() => import("./pages/HomePage")),
  Find: lazy(() => import("./pages/FindPage")),
  Post: lazy(() => import("./pages/PostRidePage")),
  Ride: lazy(() => import("./pages/RideDetailsPage")),
  Track: lazy(() => import("./pages/LiveTrackPage")),
  Chat: lazy(() => import("./pages/RideChatPage")),
  MyRides: lazy(() => import("./pages/MyRidesPage")),
  Assistant: lazy(() => import("./pages/AssistantPage")),
  Payments: lazy(() => import("./pages/PaymentsPage")),
  Safety: lazy(() => import("./pages/SafetyPage")),
  Notifications: lazy(() => import("./pages/NotificationsPage")),
  Profile: lazy(() => import("./pages/ProfilePage")),
};
const AdminApp = lazy(() => import("./pages/admin/AdminApp"));

const SetupNeeded = () => (
  <div className="center-screen"><div className="card stack"><h1>Finish setup</h1><p>Firebase isn't configured. Copy <code>.env.example</code> to <code>.env.local</code>, add your Firebase web app values, then restart the dev server. See <code>docs/FIREBASE_SETUP.md</code>.</p></div></div>
);

export default function App() {
  if (!isFirebaseConfigured) return <SetupNeeded />;
  return (
    <ErrorBoundary>
      <ToastProvider>
        <BrowserRouter>
          <AuthProvider>
            <Suspense fallback={<Spinner />}>
              <Routes>
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/admin/*" element={<AdminApp />} />
                <Route element={<Protected />}>
                  <Route element={<Layout />}>
                    <Route path="/" element={<page.Home />} />
                    <Route path="/find" element={<page.Find />} />
                    <Route path="/post" element={<page.Post />} />
                    <Route path="/ride/:rideId" element={<page.Ride />} />
                    <Route path="/ride/:rideId/edit" element={<page.Post />} />
                    <Route path="/ride/:rideId/track" element={<page.Track />} />
                    <Route path="/ride/:rideId/chat" element={<page.Chat />} />
                    <Route path="/rides" element={<page.MyRides />} />
                    <Route path="/assistant" element={<page.Assistant />} />
                    <Route path="/payments" element={<page.Payments />} />
                    <Route path="/safety" element={<page.Safety />} />
                    <Route path="/notifications" element={<page.Notifications />} />
                    <Route path="/profile" element={<page.Profile />} />
                  </Route>
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </AuthProvider>
        </BrowserRouter>
      </ToastProvider>
    </ErrorBoundary>
  );
}
