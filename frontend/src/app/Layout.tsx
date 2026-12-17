import { useMemo, useState, type ReactNode } from "react";
import { AirGappedBadge } from "../shared/components/AirGappedBadge";
import { ApixLogo } from "../shared/components/ApixLogo";
import { AvatarHex } from "../shared/components/AvatarHex";
import { Icon, type IconName } from "../shared/components/Icon";
import type { SidebarBadgeCounts } from "../shared/hooks/useSidebarBadges";
import type { ThemeMode } from "../shared/hooks/useTheme";
import { roleLabel } from "../shared/services/formatters";
import type {
  AuthenticatedUser,
  AvailabilityStatus,
  DevUserOption,
  PublicRuntimeConfig,
} from "../shared/types/api";

export type AppRoute =
  | "ask"
  | "feedback"
  | "initiatives"
  | "profile"
  | "manager"
  | "admin"
  | "compareAcl";

interface NavItem {
  id: AppRoute;
  label: string;
  icon: IconName;
  count?: number;
  highlightCount?: boolean;
  visible: boolean;
}

interface LayoutProps {
  config: PublicRuntimeConfig;
  user: AuthenticatedUser;
  devUsers: DevUserOption[];
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onSwitchDevUser: (userId: string) => void;
  badges: SidebarBadgeCounts;
  theme: ThemeMode;
  onToggleTheme: () => void;
  children: ReactNode;
}

function availabilityShortLabel(status: AvailabilityStatus): string {
  switch (status) {
    case "open":
      return "Available";
    case "urgent_only":
      return "Urgent only";
    case "focus":
      return "Focus mode";
  }
}

/**
 * Sélectionne dynamiquement 4 profils de démo représentatifs et simples à comprendre
 * (1 collaborateur standard, 1 expert, 1 manager, 1 administrateur, aucun nom codé en dur).
 */
export function selectConciseDemoUsers(
  devUsers: DevUserOption[],
  currentUserId: string,
): DevUserOption[] {
  if (devUsers.length <= 4) return devUsers;

  const picked: DevUserOption[] = [];
  const addUnique = (candidate: DevUserOption | undefined) => {
    if (candidate && !picked.some((u) => u.id === candidate.id)) {
      picked.push(candidate);
    }
  };

  // 1. Collaborateur standard (accès de base)
  addUnique(
    devUsers.find((u) => u.role === "employee" && u.group_codes.length <= 1) ??
      devUsers.find((u) => u.role === "employee"),
  );

  // 2. Expert (privilégie un profil avec accès projet étendu pour les démos)
  const experts = [...devUsers.filter((u) => u.role === "expert")].sort(
    (a, b) => b.group_codes.length - a.group_codes.length,
  );
  addUnique(experts[0]);

  // 3. Manager
  const managers = [...devUsers.filter((u) => u.role === "manager")].sort(
    (a, b) => b.group_codes.length - a.group_codes.length,
  );
  addUnique(managers[0]);

  // 4. Administrateur (ou directeur à défaut)
  addUnique(
    devUsers.find((u) => u.role === "admin") ?? devUsers.find((u) => u.role === "director"),
  );

  // Conserve l'utilisateur actif s'il avait déjà été sélectionné hors de ces 4 profils
  const current = devUsers.find((u) => u.id === currentUserId);
  if (current && !picked.some((u) => u.id === current.id)) {
    picked.unshift(current);
  }

  return picked;
}

export function Layout({
  config,
  user,
  devUsers,
  activeRoute,
  onNavigate,
  onSwitchDevUser,
  badges,
  theme,
  onToggleTheme,
  children,
}: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleDemoUsers = useMemo(
    () => selectConciseDemoUsers(devUsers, user.id),
    [devUsers, user.id],
  );
  const isDemo = config.auth_mode === "dev_local" && visibleDemoUsers.length > 0;

  const handleNav = (route: AppRoute) => {
    setSidebarOpen(false);
    onNavigate(route);
  };

  const searchItems: NavItem[] = [
    { id: "ask", label: "Ask a question", icon: "search", visible: true },
    {
      id: "feedback",
      label: "My exchanges",
      icon: "messages",
      count: badges.openExchanges,
      visible: true,
    },
    { id: "initiatives", label: "Projects & Ideas", icon: "folder", visible: true },
  ];

  const personalItems: NavItem[] = [
    {
      id: "profile",
      label: "My profile",
      icon: "shield",
      count: badges.pendingSkills,
      highlightCount: badges.pendingSkills > 0,
      visible: true,
    },
  ];

  const governanceItems: NavItem[] = [
    {
      id: "manager",
      label: "Manager workspace",
      icon: "users",
      count: badges.pendingIdeas,
      highlightCount: badges.pendingIdeas > 0,
      visible: user.is_manager_or_admin,
    },
    {
      id: "admin",
      label: "Config & Compliance",
      icon: "settings",
      visible: user.is_manager_or_admin,
    },
  ];

  const renderGroup = (heading: string, items: NavItem[]) => {
    const visible = items.filter((item) => item.visible);
    if (visible.length === 0) return null;
    return (
      <div>
        <p className="sidebar-section-title">{heading}</p>
        <ul className="sidebar-list">
          {visible.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="sidebar-item-btn"
                aria-current={activeRoute === item.id ? "page" : undefined}
                onClick={() => handleNav(item.id)}
              >
                <span className="sidebar-item-left">
                  <Icon name={item.icon} size={17} />
                  <span className="sidebar-item-text">{item.label}</span>
                </span>
                {item.count && item.count > 0 ? (
                  <span
                    className={`sidebar-counter ${item.highlightCount ? "sidebar-counter-amber" : ""}`.trim()}
                    aria-label={`${item.count} pending item(s)`}
                  >
                    {item.count}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      {/* Clean demo mode banner: 4 simple representative profiles */}
      {isDemo ? (
        <aside className="demo-banner" aria-label="Demo profile switcher">
          <div className="demo-banner-group">
            <span className="demo-banner-pill">Demo</span>
            <label htmlFor="dev-user-select">Profile:</label>
            <select
              id="dev-user-select"
              className="demo-banner-select"
              aria-label="Switch demo profile"
              value={user.id}
              onChange={(e) => onSwitchDevUser(e.target.value)}
            >
              {visibleDemoUsers.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.full_name} ({roleLabel(opt.role)})
                </option>
              ))}
            </select>
          </div>
        </aside>
      ) : null}

      <div className={`app-shell ${isDemo ? "app-shell-with-demo" : ""}`.trim()}>
        {sidebarOpen ? (
          <div
            className="sidebar-backdrop"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          />
        ) : null}

        <aside
          className={`app-sidebar ${sidebarOpen ? "app-sidebar-open" : ""}`.trim()}
          aria-label="Navigation sidebar"
        >
          <div className="sidebar-header">
            <button
              type="button"
              className="sidebar-brand-btn"
              onClick={() => handleNav("ask")}
              aria-label={`${config.app_title}: Home`}
            >
              <ApixLogo
                title={config.app_title}
                subtitle={config.organization_name}
                size={30}
              />
            </button>
            <div className="row-nowrap">
              <button
                type="button"
                className="sidebar-theme-btn"
                onClick={onToggleTheme}
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                title={theme === "dark" ? "Light theme" : "Dark theme"}
              >
                <Icon name={theme === "dark" ? "sun" : "moon"} size={15} />
              </button>
              <button
                type="button"
                className="sidebar-theme-btn sidebar-close-mobile"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close menu"
              >
                <Icon name="x" size={16} />
              </button>
            </div>
          </div>

          <nav className="sidebar-nav" aria-label="Primary navigation">
            {renderGroup("Search", searchItems)}
            {renderGroup("Personal", personalItems)}
            {renderGroup("Governance", governanceItems)}
          </nav>

          <div className="sidebar-footer">
            <button
              type="button"
              className="sidebar-user-btn"
              onClick={() => handleNav("profile")}
              title="Open my profile"
            >
              <AvatarHex name={user.full_name} size="sm" />
              <span className="sidebar-user-meta">
                <span className="sidebar-user-name">{user.full_name}</span>
                <span className="sidebar-user-status">
                  <span
                    className={`status-dot status-dot-${badges.availability}`}
                    aria-hidden="true"
                  />
                  <span>{availabilityShortLabel(badges.availability)}</span>
                </span>
              </span>
            </button>

            <AirGappedBadge appTitle={config.app_title} />
          </div>
        </aside>

        <div className="app-content-col">
          <header className="mobile-topbar">
            <button
              type="button"
              className="btn-icon"
              aria-label="Open navigation"
              onClick={() => setSidebarOpen(true)}
            >
              <Icon name="menu" size={18} />
            </button>
            <ApixLogo title={config.app_title} size={26} />
            <button
              type="button"
              className="btn-icon"
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              onClick={onToggleTheme}
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
            </button>
          </header>

          <main id="main-content" className="app-main" tabIndex={-1}>
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
