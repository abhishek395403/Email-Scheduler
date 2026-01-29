import React from 'react';
import { LayoutDashboard, Send, Clock, LogOut, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface SidebarItemProps {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick: () => void;
}

const SidebarItem: React.FC<SidebarItemProps> = ({ icon, label, active, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg transition-all text-sm ${
      active
        ? 'bg-primary-50 text-primary-600 font-semibold shadow-sm'
        : 'text-gray-500 hover:bg-gray-100'
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);

const DashboardLayout: React.FC<{ children: React.ReactNode; onCompose: () => void }> = ({ children, onCompose }) => {
  const [activeTab, setActiveTab] = React.useState('dashboard');
  const { user, logout } = useAuth();

  return (
    <div className="flex h-screen bg-white font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-100 flex flex-col p-4">
        {/* Branding & Profile */}
        <div className="space-y-4 mb-4">
          <div className="flex items-center space-x-2 px-2">
            <div className="w-10 h-10 bg-primary-600 rounded flex items-center justify-center shadow-sm">
              <span className="text-white font-extrabold text-xl font-mono">ONB</span>
            </div>
          </div>
          
          <div className="flex items-center space-x-3 px-2 py-3 bg-gray-50 rounded-xl border border-gray-100">
            <img
              src={user?.avatar || `https://ui-avatars.com/api/?name=${user?.name || 'User'}&background=10B981&color=fff`}
              alt="Avatar"
              className="w-10 h-10 rounded-full border border-gray-200"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-gray-900 truncate">{user?.name || 'User'}</p>
              <p className="text-[10px] text-gray-500 font-medium truncate uppercase tracking-tight">Full-stack Software</p>
            </div>
          </div>

          <button 
            className="w-full py-2.5 px-4 bg-primary-500 hover:bg-primary-600 text-white rounded-full font-bold text-sm transition-all shadow-md shadow-primary-200 flex items-center justify-center space-x-2"
            onClick={onCompose}
          >
            <span>Compose</span>
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1">
          <SidebarItem
            icon={<LayoutDashboard size={18} />}
            label="Scheduled"
            active={activeTab === 'dashboard'}
            onClick={() => setActiveTab('dashboard')}
          />
          <SidebarItem
             icon={<Clock size={18} />}
             label="Draft"
             active={activeTab === 'draft'}
             onClick={() => setActiveTab('draft')}
          />
          <SidebarItem
            icon={<Send size={18} />}
            label="Inboxes"
            active={activeTab === 'inboxes'}
            onClick={() => setActiveTab('inboxes')}
          />
        </nav>

        {/* Bottom Actions */}
        <div className="pt-4 mt-auto">
          <button 
            onClick={logout}
            className="flex items-center space-x-3 px-3 py-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg w-full transition-colors text-sm font-medium"
          >
            <LogOut size={18} />
            <span>Settings</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-auto bg-gray-50/30 flex flex-col">
        {/* Simplified Header from Content Area in mockup */}
        <div className="h-14 border-b border-gray-100 bg-white flex items-center px-8 justify-between shrink-0">
          <div className="flex items-center space-x-4">
             <span className="text-gray-400 font-medium text-xs uppercase tracking-widest">Scheduled</span>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
            <input 
              type="text" 
              placeholder="Search..." 
              className="pl-9 pr-4 py-1.5 bg-gray-50 border border-gray-100 rounded-lg text-xs outline-none focus:ring-1 focus:ring-primary-500 w-64 transition-all"
            />
          </div>
        </div>

        <div className="flex-1 p-6 overflow-auto">
          {children}
        </div>
      </main>
    </div>
  );
};

export default DashboardLayout;
