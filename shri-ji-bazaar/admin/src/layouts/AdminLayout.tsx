import { Outlet } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar';
import { TopBar } from '../components/TopBar';
import { useAppStore } from '../store/appStore';

export const AdminLayout = () => {
  const sidebarOpen = useAppStore((s) => s.sidebarOpen);
  const setSidebarOpen = useAppStore((s) => s.setSidebarOpen);
  return (
    <div className="flex min-h-dvh min-w-0 bg-background">
      <Sidebar />
      {sidebarOpen && <button aria-label="Close navigation menu" className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setSidebarOpen(false)} />}
      <div className={`min-w-0 w-full flex-1 transition-[margin] duration-300 ${sidebarOpen ? 'md:ml-64' : 'md:ml-16'}`}>
        <TopBar title="Shri Ji Bazaar" />
        <main className="min-w-0 p-3 sm:p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
