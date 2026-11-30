import { Navigate } from 'react-router-dom';
import { AdminLayout } from '../layouts/AdminLayout';
import { Login } from '../pages/auth/Login';
import { LandingPage } from '../pages/landing/LandingPage';
import { useAuthStore } from '../store/authStore';
import { Dashboard } from '../pages/dashboard/Dashboard';
import { Users } from '../pages/users/Users';
import { Games } from '../pages/games/Games';
import { GameDetailPage } from '../pages/games/GameDetailPage';
import { Rounds } from '../pages/rounds/Rounds';
import { CreateRoundPage } from '../pages/rounds/CreateRoundPage';
import { Results } from '../pages/results/Results';
import { ActivitiesPage } from '../pages/activities/ActivitiesPage';
import { PointsPage } from '../pages/points/PointsPage';
import { BonusesPage } from '../pages/bonuses/BonusesPage';
import { Referrals } from '../pages/referrals/Referrals';
import { NotificationsPage } from '../pages/notifications/NotificationsPage';
import { TicketsPage } from '../pages/support/TicketsPage';
import { Banners } from '../pages/banners/Banners';
import { Settings } from '../pages/settings/Settings';
import { AuditLogs } from '../pages/audit-logs/AuditLogs';
import { Wagers } from '../pages/wagers/Wagers';
import { WagerDetailPage } from '../pages/wagers/WagerDetailPage';
import { Payments } from '../pages/payments/Payments';
import { WalletHistoryPage } from '../pages/payments/WalletHistoryPage';
import { PaymentDetailPage } from '../pages/payments/PaymentDetailPage';
import { WithdrawalRequestsPage } from '../pages/withdrawals/WithdrawalRequestsPage';
import { Staff } from '../pages/staff/Staff';
import { AddFundReportPage } from '../pages/deposits/AddFundReportPage';
import { WithdrawalUpiPage } from '../pages/withdrawals/WithdrawalUpiPage';
import { WithdrawalQrPage } from '../pages/withdrawals/WithdrawalQrPage';
import { WithdrawalBankPage } from '../pages/withdrawals/WithdrawalBankPage';
import { JantriReportPage } from '../pages/jantri/JantriReportPage';
import { GameRatesPage } from '../pages/gamereates/GameRatesPage';
import { AppImagesPage } from '../pages/appimages/AppImagesPage';
import { ApkManagerPage } from '../pages/apkmanager/ApkManagerPage';
import { VideosPage } from '../pages/videos/VideosPage';
import { ContactSettingsPage } from '../pages/contacts/ContactSettingsPage';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

export const routes = [
  { path: '/login', element: <Login />, public: true },
  {
    path: '/',
    element: <ProtectedRoute><AdminLayout /></ProtectedRoute>,
    children: [
      { path: 'dashboard', element: <Dashboard /> },
      { path: 'users', element: <Users /> },
      { path: 'games', element: <Games /> },
      { path: 'games/:id', element: <GameDetailPage /> },
      { path: 'rounds', element: <Rounds /> },
      { path: 'rounds/create', element: <CreateRoundPage /> },
      { path: 'results', element: <Results /> },
      { path: 'activities', element: <ActivitiesPage /> },
      { path: 'points', element: <PointsPage /> },
      { path: 'bonuses', element: <BonusesPage /> },
      { path: 'referrals', element: <Referrals /> },
      { path: 'notifications', element: <NotificationsPage /> },
      { path: 'support', element: <TicketsPage /> },
      { path: 'banners', element: <Banners /> },
      { path: 'settings', element: <Settings /> },
      { path: 'audit-logs', element: <AuditLogs /> },
      { path: 'wagers', element: <Wagers /> },
      { path: 'wagers/:id', element: <WagerDetailPage /> },
      { path: 'payments', element: <Payments /> },
      { path: 'wallet-history', element: <WalletHistoryPage /> },
      { path: 'payments/:id', element: <PaymentDetailPage /> },
      { path: 'staff', element: <Staff /> },
      { path: 'games/rates', element: <GameRatesPage /> },
      { path: 'add-fund-report', element: <AddFundReportPage /> },
      { path: 'withdrawals/upi', element: <WithdrawalUpiPage /> },
      { path: 'withdrawals/qr', element: <WithdrawalQrPage /> },
      { path: 'withdrawals/bank', element: <WithdrawalBankPage /> },
      { path: 'withdrawal-requests', element: <WithdrawalRequestsPage /> },
      { path: 'jantri-report', element: <JantriReportPage /> },
      { path: 'app-images', element: <AppImagesPage /> },
      { path: 'apk-manager', element: <ApkManagerPage /> },
      { path: 'videos', element: <VideosPage /> },
      { path: 'contact-settings', element: <ContactSettingsPage /> },
      { index: true, element: <Navigate to="/home" replace /> },
      { path: 'home', element: <LandingPage /> },
      // Any unrecognised path lands on the brand screen instead of a blank
      // white screen.
      { path: '*', element: <Navigate to="/home" replace /> },
    ],
  },
];
