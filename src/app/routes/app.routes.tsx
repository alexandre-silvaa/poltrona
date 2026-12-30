import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { LoginPage } from "@/features/auth/login/pages/login.page";
import { ForgotPasswordPage } from "@/features/auth/password-reset/pages/forgot-password.page";
import { SignUpPage } from "@/features/auth/signup/pages/signup.page";
import { CustomersPage } from "@/features/customers/pages/customers.page";
import { CustomerDetailsPage } from "@/features/customers/pages/customer-details.page";
import { DashboardPage } from "@/features/dashboard/pages/dashboard.page";
import { DemoPage } from "@/features/demo/pages/demo.page";
import { PaymentsPage } from "@/features/payments/pages/payments.page";
import { ProfilePage } from "@/features/profile/pages/profile.page";
import { SchedulePage } from "@/features/schedule/pages/schedule.page";
import { VaultGate } from "@/features/vault/components/vault-gate";
import { VaultSettingsPage } from "@/features/vault/pages/vault-settings.page";
import { DashboardLayout } from "@/shared/layouts/dashboard.layout";
import { ProtectedRoute } from "./protected-route";
import { PublicRoute } from "./public-route";
import { RouteErrorBoundary } from "./error-boundary";

const router = createBrowserRouter([
  // Aberta a todos, com ou sem login
  {
    path: "/demo",
    element: <DemoPage />,
    errorElement: <RouteErrorBoundary />,
  },

  // Fora de PublicRoute: aceitar o código inicia a sessão antes da troca da senha
  {
    path: "/forgot-password",
    element: <ForgotPasswordPage />,
    errorElement: <RouteErrorBoundary />,
  },

  // Rotas públicas (apenas deslogados)
  {
    element: <PublicRoute />,
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        path: "/login",
        element: <LoginPage />,
      },
      {
        path: "/signup",
        element: <SignUpPage />,
      },
    ],
  },

  // Rotas protegidas (apenas autenticados)
  {
    element: <ProtectedRoute />,
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        // Só passa com o cofre aberto
        element: <VaultGate />,
        children: [
          {
            element: <DashboardLayout />,
            children: [
              {
                path: "/",
                element: <DashboardPage />,
              },
              {
                path: "/schedule",
                element: <SchedulePage />,
              },
              {
                path: "/customers",
                element: <CustomersPage />,
              },
              {
                path: "/customers/:id",
                element: <CustomerDetailsPage />,
              },
              {
                path: "/payments",
                element: <PaymentsPage />,
              },
              {
                path: "/profile",
                element: <ProfilePage />,
              },
              {
                path: "/vault",
                element: <VaultSettingsPage />,
              },
            ],
          },
        ],
      },
    ],
  },
]);

export function AppRoutes() {
  return <RouterProvider router={router} />;
}
