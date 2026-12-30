import { Link, useLocation } from "react-router-dom";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/shared/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { BrandMark } from "@/shared/components/brand/brand-mark";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";
import { useAuth } from "@/app/providers/auth.provider";
import { useTheme } from "@/app/providers/theme.provider";
import { config } from "@/shared/config/config";
import { isDemo } from "@/shared/demo/demo-mode";
import { cn } from "@/shared/lib/utils";
import { vault } from "@/shared/vault/vault-session";
import {
  CalendarDays,
  ChevronsUpDown,
  CreditCard,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  Moon,
  Sun,
  SunMedium,
  UserRound,
  Users,
} from "lucide-react";

const NAV_ITEMS = [
  { title: "Hoje", url: "/", icon: SunMedium },
  { title: "Agenda", url: "/schedule", icon: CalendarDays },
  { title: "Pacientes", url: "/customers", icon: Users },
  { title: "Pagamentos", url: "/payments", icon: CreditCard },
];

const THEME_OPTIONS = [
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Escuro", icon: Moon },
  { value: "system", label: "Sistema", icon: Laptop },
] as const;

type ThemeValue = (typeof THEME_OPTIONS)[number]["value"];

function isThemeValue(value: unknown): value is ThemeValue {
  return THEME_OPTIONS.some((option) => option.value === value);
}

function isRouteActive(pathname: string, url: string) {
  return url === "/" ? pathname === "/" : pathname === url || pathname.startsWith(`${url}/`);
}

export function AppSidebar() {
  const { user, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const { isMobile, setOpenMobile } = useSidebar();
  const location = useLocation();

  const metadataName =
    typeof user?.user_metadata?.name === "string" ? user.user_metadata.name : "";
  const displayName = metadataName || user?.email || "Profissional";
  const initials = (metadataName || user?.email || "PS")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="flex-row items-center justify-between p-3 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:p-2">
        <Link
          to="/"
          onClick={closeOnMobile}
          className="flex min-h-11 items-center gap-2.5 rounded-md px-1 text-xl font-bold outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <BrandMark className="size-8 shrink-0" />
          <span className="group-data-[collapsible=icon]:sr-only">{config.appName}</span>
        </Link>
        <SidebarTrigger
          aria-label="Recolher ou abrir o menu"
          className="hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground max-md:hidden"
        />
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive = isRouteActive(location.pathname, item.url);
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={item.title}
                      className={cn(
                        "h-11 px-3 text-base data-active:font-semibold",
                        !isActive && "hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground",
                      )}
                      render={
                        <Link
                          to={item.url}
                          onClick={closeOnMobile}
                          aria-current={isActive ? "page" : undefined}
                        >
                          <item.icon />
                          <span>{item.title}</span>
                        </Link>
                      }
                    />
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          {!isDemo && (
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip="Trancar o cofre"
                className="h-11 px-3 text-base hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground"
                onClick={vault.lock}
              >
                <Lock />
                <span>Trancar</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton
                    size="lg"
                    className="hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
                  >
                    <Avatar className="size-8 rounded-lg">
                      <AvatarFallback className="rounded-lg bg-sidebar-foreground/15 text-xs font-semibold text-current">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-medium">{displayName}</span>
                      {metadataName && user?.email && (
                        <span className="truncate text-xs opacity-85">
                          {user.email}
                        </span>
                      )}
                    </div>
                    <ChevronsUpDown className="ml-auto size-4" />
                  </SidebarMenuButton>
                }
              />
              <DropdownMenuContent
                className="w-(--anchor-width) min-w-56 rounded-lg"
                side={isMobile ? "top" : "right"}
                align="end"
                sideOffset={4}
              >
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="truncate">{user?.email ?? displayName}</DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Tema</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={theme}
                    onValueChange={(value) => {
                      if (isThemeValue(value)) setTheme(value);
                    }}
                  >
                    {THEME_OPTIONS.map((option) => (
                      <DropdownMenuRadioItem key={option.value} value={option.value}>
                        <option.icon />
                        {option.label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link to="/profile" onClick={closeOnMobile} />}>
                  <UserRound />
                  Perfil
                </DropdownMenuItem>
                {!isDemo && (
                  <DropdownMenuItem render={<Link to="/vault" onClick={closeOnMobile} />}>
                    <KeyRound />
                    Cofre
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem variant="destructive" onClick={() => signOut()}>
                  <LogOut />
                  {isDemo ? "Sair da demonstração" : "Sair da conta"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
