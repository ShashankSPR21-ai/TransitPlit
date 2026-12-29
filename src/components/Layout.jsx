import { Suspense, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Bell, Bot, CarFront, CircleUser, Compass, IndianRupee, LayoutDashboard, Menu, PlusCircle, Search, ShieldAlert, WifiOff, X } from "lucide-react";
import { useAuth } from "../context/auth";
import { useLive } from "../hooks/useLive";
import { useOnline } from "../hooks/useMisc";
import { myNotificationsQuery } from "../services/notifications";
import ErrorBoundary from "./ErrorBoundary";
import { Spinner } from "./ui";

const MAIN = [["/", "Home", Compass], ["/find", "Find", Search], ["/post", "Post", PlusCircle], ["/rides", "My rides", CarFront]];
const MORE = [["/assistant", "Assistant", Bot], ["/payments", "Payments", IndianRupee], ["/safety", "Safety", ShieldAlert], ["/profile", "Profile", CircleUser]];

const Item = ({ to, label, icon: Icon, onClick }) => <NavLink to={to} end={to === "/"} onClick={onClick}><Icon size={20} /><span>{label}</span></NavLink>;

export default function Layout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const online = useOnline();
  const [menuOpen, setMenuOpen] = useState(false);
  const { data: notes = [] } = useLive(`notifications:${user.uid}`, () => myNotificationsQuery(user.uid));
  const unread = notes.filter((n) => !n.read).length;
  const close = () => setMenuOpen(false);

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand"><img src="/icons/icon-192.png" alt="" /> TransitSplit</NavLink>
        <nav aria-label="Primary">{[...MAIN, ...MORE].map(([to, label, icon]) => <Item key={to} to={to} label={label} icon={icon} />)}</nav>
        <NavLink to="/admin" className="sidebar-foot"><LayoutDashboard size={16} /> Admin console</NavLink>
      </aside>
      <div className="content">
        <header className="topbar">
          <NavLink to="/" className="brand mobile-only"><img src="/icons/icon-192.png" alt="" /> TransitSplit</NavLink>
          <span className="spacer" />
          <NavLink to="/notifications" className="icon-btn" aria-label={`Notifications, ${unread} unread`}><Bell size={20} />{unread > 0 && <span className="dot">{unread > 9 ? "9+" : unread}</span>}</NavLink>
          <button type="button" className="icon-btn mobile-only" onClick={() => setMenuOpen((o) => !o)} aria-label="Menu" aria-expanded={menuOpen}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
        </header>
        {menuOpen && <nav className="drawer" aria-label="More">{MORE.map(([to, label, icon]) => <Item key={to} to={to} label={label} icon={icon} onClick={close} />)}</nav>}
        {!online && <div className="offline" role="alert"><WifiOff size={15} /> You're offline. Changes can't be saved until you reconnect.</div>}
        <main>
          <ErrorBoundary key={pathname}><Suspense fallback={<Spinner />}><Outlet /></Suspense></ErrorBoundary>
        </main>
      </div>
      <nav className="bottomnav" aria-label="Primary mobile">{MAIN.map(([to, label, icon]) => <Item key={to} to={to} label={label} icon={icon} onClick={close} />)}</nav>
    </div>
  );
}
