// components/dashboard/DashboardNav.tsx - VERSÃO OTIMIZADA
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { useState, useEffect, useRef, useMemo, useCallback, lazy, Suspense } from "react";
import {
  Home,
  Package,
  ShoppingCart,
  DollarSign,
  BarChart3,
  Menu,
  X,
  LogOut,
  Tag,
  Palette,
  Ruler,
  Users,
  Grid,
  VenusAndMars,
  Settings,
  UserCog,
  StoreIcon,
  BellIcon,
  MailIcon,
  Receipt,
  User,
  Loader2,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import React from "react";

// Lazy loading para componentes pesados
const NotificationBellLazy = lazy(() => 
  import("@/components/notifications/NotificationBell").then(mod => ({ default: mod.NotificationBell }))
);

// Cache de navegação para evitar recálculos
const navigationByRole = {
  admin: [
    { name: "Visão Geral", href: "/dashboard", icon: Home, requiredRole: "admin" },
    { name: "Produtos", href: "/dashboard/produtos", icon: Package, requiredRole: "admin" },
    { name: "Pedidos", href: "/dashboard/pedidos", icon: ShoppingCart, requiredRole: "admin" },
    { name: "Clientes", href: "/dashboard/clientes", icon: Users, requiredRole: "admin" },
    { name: "Financeiro", href: "/dashboard/financeiro", icon: DollarSign, requiredRole: "admin" },
    { name: "Relatórios", href: "/dashboard/relatorios", icon: BarChart3, requiredRole: "admin" },
    { name: "Contador", href: "/dashboard/contador", icon: Receipt, requiredRole: "admin" },
    { name: "NFe", href: "/dashboard/nfe", icon: StoreIcon, requiredRole: "admin" },
    { name: "Notificações", href: "/dashboard/notificacoes", icon: BellIcon, requiredRole: "admin" },
    { name: "Newsletter", href: "/dashboard/newsletter", icon: MailIcon, requiredRole: "admin" },
    { name: "Mercado Livre", href: "/dashboard/mercado-livre/auth", icon: StoreIcon, requiredRole: "admin" },
    { name: "Configuração ML", href: "/dashboard/mercado-livre/config", icon: Settings, requiredRole: "admin" },
  ],
  contador: [
    { name: "Contador", href: "/dashboard/contador", icon: Receipt, requiredRole: "contador" },
    { name: "Financeiro", href: "/dashboard/financeiro", icon: DollarSign, requiredRole: "contador" },
    { name: "Relatórios", href: "/dashboard/relatorios", icon: BarChart3, requiredRole: "contador" },
    { name: "NFe", href: "/dashboard/nfe", icon: StoreIcon, requiredRole: "contador" },
  ],
  vendedor: [
    { name: "Visão Geral", href: "/dashboard", icon: Home, requiredRole: "vendedor" },
    { name: "Produtos", href: "/dashboard/produtos", icon: Package, requiredRole: "vendedor" },
    { name: "Pedidos", href: "/dashboard/pedidos", icon: ShoppingCart, requiredRole: "vendedor" },
  ],
  usuario: [
    { name: "Visão Geral", href: "/dashboard", icon: Home, requiredRole: "usuario" },
    { name: "Pedidos", href: "/dashboard/pedidos", icon: ShoppingCart, requiredRole: "usuario" },
  ],
};

const configItems = [
  { name: "Banners", href: "/dashboard/banners", icon: BellIcon, requiredRole: "admin" },
  { name: "Sessões", href: "/dashboard/sessoes", icon: Package, requiredRole: "admin" },
  { name: "Categorias", href: "/dashboard/categorias", icon: Grid, requiredRole: "admin" },
  { name: "Marcas", href: "/dashboard/marcas", icon: Tag, requiredRole: "admin" },
  { name: "Cores", href: "/dashboard/cores", icon: Palette, requiredRole: "admin" },
  { name: "Tamanhos", href: "/dashboard/tamanhos", icon: Ruler, requiredRole: "admin" },
  { name: "Gêneros", href: "/dashboard/generos", icon: VenusAndMars, requiredRole: "admin" },
];

const adminItems = [
  { name: "Usuários", href: "/dashboard/admin/users", icon: UserCog, requiredRole: "admin" },
  { name: "Configurações", href: "/dashboard/configuracoes-fiscais", icon: Settings, requiredRole: "admin" },
];

// Componente de seção colapsável memoizado
const CollapsibleSection = React.memo(({ title, children, defaultCollapsed = false, compact = false }: { title: string; children: React.ReactNode; defaultCollapsed?: boolean; compact?: boolean }) => {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);

  if (compact) {
    return <div className="mb-3">{children}</div>;
  }

  return (
    <div className="mb-6">
      <button
        type="button"
        aria-expanded={!isCollapsed}
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="flex items-center justify-between w-full text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3 px-4 hover:text-gray-300 transition-colors"
      >
        <span>{title}</span>
        {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
      </button>
      {!isCollapsed && children}
    </div>
  );
});

CollapsibleSection.displayName = 'CollapsibleSection';

// Componente de item de navegação memoizado
const NavItem = React.memo(({ item, pathname, closeMenu, compact = false }: { item: any; pathname: string; closeMenu: () => void; compact?: boolean }) => {
  const Icon = item.icon;
  const isActive = pathname === item.href;
  
  return (
    <li>
      <Link
        href={item.href}
        prefetch={false} // Desabilita prefetch automático
        aria-label={item.name}
        title={compact ? item.name : undefined}
        className={cn(
          "flex items-center rounded-lg transition-all duration-200",
          compact ? "justify-center px-2 py-3" : "px-4 py-3",
          isActive
            ? "bg-blue-600 text-white shadow-lg"
            : "text-gray-300 hover:bg-gray-700 hover:text-white"
        )}
        onClick={closeMenu}
      >
        <Icon size={20} className={cn("flex-shrink-0", !compact && "mr-3")} />
        {!compact && <span className="text-sm font-medium truncate">{item.name}</span>}
      </Link>
    </li>
  );
});

NavItem.displayName = 'NavItem';

export default function DashboardNav() {
  const pathname = usePathname();
  const { perfil, signOut, loading: authLoading } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const isCompact = !isMobile && isSidebarCollapsed;

  // Mostrar placeholder enquanto carrega
  useEffect(() => {
    if (!authLoading) {
      // Pequeno delay para evitar flash
      const timer = setTimeout(() => setIsReady(true), 50);
      return () => clearTimeout(timer);
    }
  }, [authLoading]);

  // Memoizar navegação baseada no perfil
  const navigation = useMemo(() => {
    if (!perfil) return [];
    const role = perfil.tipo as keyof typeof navigationByRole;
    return navigationByRole[role] || navigationByRole.usuario;
  }, [perfil]);

  const visibleConfigItems = useMemo(() => {
    if (perfil?.tipo !== 'admin') return [];
    return configItems;
  }, [perfil]);

  const visibleAdminItems = useMemo(() => {
    if (perfil?.tipo !== 'admin') return [];
    return adminItems;
  }, [perfil]);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      setIsCollapsed(mobile);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const closeMenu = useCallback(() => {
    if (isMobile) setIsCollapsed(true);
  }, [isMobile]);

  const handleLogout = useCallback(async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await signOut();
    } catch (error) {
      console.error("Erro ao fazer logout:", error);
    } finally {
      setIsLoggingOut(false);
    }
  }, [isLoggingOut, signOut]);

  const showConfig = visibleConfigItems.length > 0;
  const showAdmin = visibleAdminItems.length > 0;

  // Placeholder enquanto carrega
  if (!isReady || authLoading) {
    return (
      <div className="fixed inset-y-0 left-0 z-40 h-dvh w-64 bg-gray-800 p-4 lg:relative lg:translate-x-0">
        <div className="animate-pulse space-y-4">
          <div className="h-[60px] bg-gray-700 rounded"></div>
          <div className="space-y-2">
            <div className="h-10 bg-gray-700 rounded"></div>
            <div className="h-10 bg-gray-700 rounded"></div>
            <div className="h-10 bg-gray-700 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label={isCollapsed ? "Abrir menu" : "Fechar menu"}
        aria-controls="dashboard-sidebar"
        aria-expanded={!isCollapsed}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-gray-800 dark:bg-gray-900 text-white rounded-md shadow-lg"
        onClick={() => setIsCollapsed(!isCollapsed)}
      >
        {isCollapsed ? <Menu size={24} /> : <X size={24} />}
      </button>

      {!isCollapsed && isMobile && (
        <button
          type="button"
          aria-label="Fechar menu"
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={closeMenu}
        />
      )}

      <nav
        ref={navRef}
        id="dashboard-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex h-dvh w-64 shrink-0 flex-col justify-between overflow-y-auto bg-gray-800 p-4 text-white transition-all duration-300 lg:relative lg:translate-x-0",
          isSidebarCollapsed ? "lg:w-20" : "lg:w-64",
          isCollapsed ? "-translate-x-full" : "translate-x-0"
        )}
      >
        <div>
          <div className={cn("mb-8 flex items-center", isCompact ? "justify-center" : "justify-between")}>
            {!isCompact && (
              <div className="w-[130px] h-[60px]">
                <img
                  src="/logomarca.jpg"
                  alt="Logo do Sistema"
                  className="w-full h-full object-contain"
                  loading="lazy" // Lazy loading da logo
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
            )}
            <button
              type="button"
              aria-label={isSidebarCollapsed ? "Expandir menu lateral" : "Recolher menu lateral"}
              aria-controls="dashboard-sidebar"
              aria-expanded={!isSidebarCollapsed}
              title={isSidebarCollapsed ? "Expandir menu lateral" : "Recolher menu lateral"}
              className="hidden lg:inline-flex items-center justify-center rounded-md p-2 text-gray-300 hover:bg-gray-700 hover:text-white transition-colors"
              onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
            >
              {isSidebarCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
            </button>
          </div>

          {navigation.length > 0 && (
            <CollapsibleSection title="Principal" defaultCollapsed={false} compact={isCompact}>
              <ul className="space-y-1">
                {navigation.map((item) => (
                  <NavItem key={item.name} item={item} pathname={pathname} closeMenu={closeMenu} compact={isCompact} />
                ))}
              </ul>
            </CollapsibleSection>
          )}

          {showConfig && (
            <CollapsibleSection title="Configurações" defaultCollapsed={true} compact={isCompact}>
              <ul className="space-y-1">
                {visibleConfigItems.map((item) => (
                  <NavItem key={item.name} item={item} pathname={pathname} closeMenu={closeMenu} compact={isCompact} />
                ))}
              </ul>
            </CollapsibleSection>
          )}

          {showAdmin && (
            <CollapsibleSection title="Administração" defaultCollapsed={true} compact={isCompact}>
              <ul className="space-y-1">
                {visibleAdminItems.map((item) => (
                  <NavItem key={item.name} item={item} pathname={pathname} closeMenu={closeMenu} compact={isCompact} />
                ))}
              </ul>
            </CollapsibleSection>
          )}
        </div>

        <div className="border-t border-gray-700 pt-4 mt-6">
          {!isCompact && (
            <div className="mb-4 flex justify-center">
              <ThemeToggle label="Tema do sistema" />
            </div>
          )}
          <div className={cn("mb-3", isCompact ? "flex justify-center" : "flex items-center space-x-2 px-2")}>
            {isCompact ? (
              <span
                role="img"
                aria-label={perfil?.nome || perfil?.email || "Usuário"}
                title={perfil?.nome || perfil?.email || "Usuário"}
              >
                <User size={16} className="text-gray-400" />
              </span>
            ) : (
              <>
                <User size={16} className="text-gray-400 flex-shrink-0" />
                <div className="text-sm text-gray-400 truncate flex-1" title={perfil?.email || perfil?.nome || ""}>
                  {perfil?.nome || perfil?.email || "Usuário"}
                </div>
                <span className={cn(
                  "text-xs px-2 py-1 rounded-full whitespace-nowrap",
                  perfil?.tipo === 'admin' && "bg-red-500/20 text-red-400",
                  perfil?.tipo === 'contador' && "bg-blue-500/20 text-blue-400",
                  perfil?.tipo === 'vendedor' && "bg-green-500/20 text-green-400",
                  perfil?.tipo === 'usuario' && "bg-gray-500/20 text-gray-400"
                )}>
                  {perfil?.tipo === 'contador' ? 'Contador' :
                   perfil?.tipo === 'vendedor' ? 'Vendedor' :
                   perfil?.tipo === 'admin' ? 'Admin' : 'Usuário'}
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            aria-label="Sair do Sistema"
            title={isCompact ? "Sair do Sistema" : undefined}
            onClick={handleLogout}
            disabled={isLoggingOut}
            className={cn(
              "flex items-center w-full py-3 text-red-400 hover:text-red-300 hover:bg-gray-700 rounded-lg transition-colors border border-red-500/30 hover:border-red-400/50 disabled:opacity-50 disabled:cursor-not-allowed",
              isCompact ? "justify-center px-2" : "px-4",
            )}
          >
            {isLoggingOut ? (
              <Loader2 size={18} className={cn("animate-spin flex-shrink-0", !isCompact && "mr-3")} />
            ) : (
              <LogOut size={18} className={cn("flex-shrink-0", !isCompact && "mr-3")} />
            )}
            {!isCompact && (
              <span className="text-sm font-medium">
                {isLoggingOut ? "Saindo..." : "Sair do Sistema"}
              </span>
            )}
          </button>
        </div>
      </nav>
    </>
  );
}