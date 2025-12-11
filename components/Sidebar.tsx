import React from 'react';
import { 
  HomeIcon, 
  ShoppingCartIcon, 
  CreditCardIcon, 
  ChartBarIcon, 
  CubeIcon,
  UserGroupIcon
} from '@heroicons/react/24/outline';

interface SidebarProps {
  currentView: string;
  onChangeView: (view: string) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ currentView, onChangeView }) => {
  const menuItems = [
    { id: 'DASHBOARD', label: 'Dashboard', icon: HomeIcon },
    { id: 'REVENUE', label: 'Siklus Pendapatan', icon: ShoppingCartIcon },
    { id: 'EXPENDITURE', label: 'Siklus Pengeluaran', icon: CreditCardIcon },
    { id: 'INVENTORY', label: 'Master Data / Stok', icon: CubeIcon },
    { id: 'REPORTS', label: 'Laporan & Analisis', icon: ChartBarIcon },
  ];

  return (
    <div className="w-64 bg-slate-900 text-white flex flex-col h-screen fixed left-0 top-0 overflow-y-auto">
      <div className="p-6 border-b border-slate-700">
        <h1 className="text-xl font-bold tracking-wider">SIA<span className="text-blue-400">PINTAR</span></h1>
        <p className="text-xs text-slate-400 mt-1">Sistem Informasi Akuntansi</p>
      </div>

      <nav className="flex-1 p-4 space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onChangeView(item.id)}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors duration-200 ${
                isActive 
                  ? 'bg-blue-600 text-white shadow-lg' 
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-700">
        <div className="flex items-center space-x-3 text-slate-400 text-sm">
           <UserGroupIcon className="w-5 h-5" />
           <span>v1.0.0 Enterprise</span>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
