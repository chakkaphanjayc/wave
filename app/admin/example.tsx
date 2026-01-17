import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  UtensilsCrossed, 
  Store, 
  Package, 
  Users, 
  Search, 
  Plus, 
  Bell,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  Download,
  ChefHat,
  Smartphone,
  Settings,
  HelpCircle,
  LogOut,
  MoreHorizontal,
  ChevronDown,
  Grid,
  Zap,
  Coffee,
  IceCream,
  Pizza,
  ShoppingBag,
  CheckCircle2
} from 'lucide-react';

// --- Page Layout Wrapper Component ---
// คอมโพเนนต์สำหรับควบคุมโครงสร้างหน้าให้เหมือนกันทุกหน้า
const PageWrapper = ({ title, subtitle, actions, children }) => (
  <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-700">
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-[32px] border border-gray-50 shadow-sm">
      <div>
        <h2 className="text-3xl font-black text-gray-800">{title}</h2>
        <p className="text-sm text-gray-400 font-medium">{subtitle}</p>
      </div>
      <div className="flex items-center gap-2">
        {actions}
      </div>
    </div>
    {children}
  </div>
);

const App = () => {
  const [currentView, setCurrentView] = useState('menu');
  const [activeCategory, setActiveCategory] = useState('All');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  // ข้อมูลจำลองสำหรับหน้า Dashboard
  const stats = [
    { title: 'รายได้รวม (Revenue)', value: '฿125,400.00', trend: '+12.5%', isUp: true, icon: <LayoutDashboard size={20} />, color: 'bg-blue-50 text-blue-600' },
    { title: 'ออเดอร์ทั้งหมด', value: '1,284', trend: '+5.2%', isUp: true, icon: <UtensilsCrossed size={20} />, color: 'bg-emerald-50 text-emerald-600' },
    { title: 'ร้านค้าที่เปิดอยู่', value: '45', trend: 'คงที่', isUp: true, icon: <Store size={20} />, color: 'bg-violet-50 text-violet-600' },
    { title: 'สินค้าทั้งหมด', value: '320', trend: '-2.4%', isUp: false, icon: <Package size={20} />, color: 'bg-amber-50 text-amber-600' },
  ];

  const categoryData = [
    { id: 1, name: 'Main Course', icon: <UtensilsCrossed size={22} />, count: 24, color: 'text-blue-500' },
    { id: 2, name: 'Appetizers', icon: <Pizza size={22} />, count: 12, color: 'text-orange-500' },
    { id: 3, name: 'Beverages', icon: <Coffee size={22} />, count: 45, color: 'text-cyan-500' },
    { id: 4, name: 'Desserts', icon: <IceCream size={22} />, count: 18, color: 'text-pink-500' },
    { id: 5, name: 'Special Set', icon: <Zap size={22} />, count: 6, color: 'text-amber-500' },
    { id: 6, name: 'Takeaway', icon: <ShoppingBag size={22} />, count: 30, color: 'text-indigo-500' },
  ];

  const pushProducts = [
    { id: 101, name: 'ส้มตำไทยปูม้า', price: 185, status: 'Active', imageColor: 'bg-orange-50' },
    { id: 102, name: 'ไก่ย่างเขาสวนกวาง', price: 220, status: 'Active', imageColor: 'bg-amber-50' },
    { id: 103, name: 'แกงส้มชะอมกุ้ง', price: 250, status: 'Inactive', imageColor: 'bg-red-50' },
    { id: 104, name: 'น้ำตกคอหมูย่าง', price: 155, status: 'Active', imageColor: 'bg-emerald-50' },
  ];

  return (
    <div className="flex h-screen bg-[#FDFDFD] font-sans text-[#1C1B1F] antialiased">
      {/* Sidebar */}
      <aside className="w-64 bg-white flex flex-col border-r border-gray-100/80">
        <div className="h-20 flex items-center px-8">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center mr-3 shadow-lg shadow-blue-200">
             <div className="w-4 h-4 bg-white rounded-sm rotate-45"></div>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-gray-800">
            Wave<span className="text-blue-600">Admin</span>
          </h1>
        </div>
        
        <nav className="flex-1 px-4 py-4 space-y-1">
          <SidebarItem 
            icon={<LayoutDashboard size={18} />} 
            label="Dashboard" 
            active={currentView === 'dashboard'} 
            onClick={() => setCurrentView('dashboard')} 
          />
          <SidebarItem 
            icon={<UtensilsCrossed size={18} />} 
            label="Management" 
            active={currentView === 'menu'} 
            onClick={() => setCurrentView('menu')} 
          />
          <SidebarItem icon={<Store size={18} />} label="Branches" />
          <SidebarItem icon={<Package size={18} />} label="Inventory" />
          <SidebarItem icon={<Users size={18} />} label="Staff" />
          <SidebarItem icon={<Settings size={18} />} label="Settings" />
        </nav>

        <div className="p-4 mt-auto">
          <div className="bg-gray-50 rounded-2xl p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 border-2 border-white shadow-sm flex items-center justify-center text-blue-600 font-bold">
              AD
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold truncate">Admin Somchai</p>
              <p className="text-[10px] text-gray-400 uppercase tracking-tighter">Owner Account</p>
            </div>
            <LogOut size={14} className="text-gray-400 hover:text-red-500 cursor-pointer transition-colors" />
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top App Bar */}
        <header className="h-20 bg-white/70 backdrop-blur-xl sticky top-0 z-20 px-8 flex items-center justify-between border-b border-gray-50">
          <div className="flex items-center gap-4 flex-1">
            <div className={`flex items-center gap-3 px-5 py-2.5 rounded-2xl transition-all duration-300 ${isSearchFocused ? 'bg-white shadow-md ring-1 ring-blue-100 w-1/2' : 'bg-gray-100/60 w-1/3'}`}>
              <Search className={`h-4 w-4 transition-colors ${isSearchFocused ? 'text-blue-500' : 'text-gray-400'}`} />
              <input
                type="text"
                className="bg-transparent border-none text-sm focus:outline-none w-full text-gray-600 placeholder:text-gray-400"
                placeholder="ค้นหาข้อมูลในระบบ..."
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setIsSearchFocused(false)}
              />
            </div>
          </div>

          <div className="flex items-center gap-3 pl-4">
            <button className="p-2.5 text-gray-500 hover:bg-gray-100 rounded-xl transition-all relative">
              <Bell size={18} />
              <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-blue-500 rounded-full border-2 border-white"></span>
            </button>
            <div className="h-8 w-[1px] bg-gray-100 mx-2"></div>
            <button className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all active:scale-95">
              <Plus size={16} />
              สร้างรายการใหม่
            </button>
          </div>
        </header>

        {/* Scrollable Area */}
        <div className="flex-1 overflow-y-auto bg-[#FDFDFD]/50">
          <div className="p-8 max-w-[1400px] mx-auto w-full">
            {currentView === 'dashboard' ? (
              /* Dashboard View */
              <PageWrapper 
                title="Business Overview" 
                subtitle="สรุปภาพรวมการดำเนินงานของสาขาทั้งหมดในวันนี้"
                actions={
                  <button className="flex items-center gap-2 px-5 py-3 bg-gray-50 text-gray-700 rounded-2xl font-bold text-xs hover:bg-gray-100 transition-all">
                    <Download size={16} />
                    Download Report
                  </button>
                }
              >
                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {stats.map((s, i) => (
                      <div key={i} className="bg-white p-6 rounded-[28px] border border-gray-50 shadow-sm hover:shadow-md transition-shadow">
                        <div className={`w-10 h-10 rounded-xl mb-4 flex items-center justify-center ${s.color}`}>{s.icon}</div>
                        <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">{s.title}</p>
                        <p className="text-2xl font-black text-gray-800 mt-1">{s.value}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <div className="lg:col-span-8 bg-white p-8 rounded-[32px] border border-gray-50 shadow-sm min-h-[300px] flex items-center justify-center">
                       <p className="text-gray-300 font-bold italic">Revenue Trend Chart Placeholder</p>
                    </div>
                    <div className="lg:col-span-4 bg-white p-8 rounded-[32px] border border-gray-50 shadow-sm">
                       <h3 className="text-lg font-bold mb-4">Top Stores</h3>
                       <div className="space-y-4">
                         {[1,2,3].map(i => (
                           <div key={i} className="flex justify-between items-center p-3 hover:bg-gray-50 rounded-2xl transition-colors">
                              <span className="text-sm font-bold text-gray-600">Store Branch #{i}</span>
                              <span className="text-sm font-black text-blue-600">฿{(40000/i).toLocaleString()}</span>
                           </div>
                         ))}
                       </div>
                    </div>
                  </div>
                </div>
              </PageWrapper>
            ) : (
              /* Management View */
              <PageWrapper 
                title="Store Management" 
                subtitle="จัดการหมวดหมู่และสินค้าที่ต้องการผลักดันไปยังหน้าขาย"
                actions={
                  <>
                    <button className="p-3 bg-gray-50 text-gray-400 rounded-2xl hover:text-blue-600 transition-all">
                      <Grid size={20} />
                    </button>
                    <button className="px-5 py-3 bg-gray-50 text-xs font-bold text-gray-600 rounded-2xl hover:bg-gray-100 transition-all">
                      Manage Units
                    </button>
                  </>
                }
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  {/* Left Column: Categories Grid (60%) */}
                  <div className="lg:col-span-7 space-y-6">
                    <div className="flex items-center justify-between px-2">
                       <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                         <div className="w-1.5 h-6 bg-blue-500 rounded-full"></div>
                         หมวดหมู่สินค้า
                       </h3>
                       <button className="text-xs font-bold text-blue-600 hover:underline">แก้ไขทั้งหมด</button>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      {categoryData.map(cat => (
                        <div key={cat.id} className="group bg-white p-6 rounded-[32px] border border-gray-50 shadow-[0_8px_30px_rgb(0,0,0,0.02)] hover:shadow-[0_12px_40px_rgb(59,130,246,0.08)] hover:-translate-y-1 transition-all duration-300 cursor-pointer">
                          <div className={`w-14 h-14 rounded-[22px] bg-gray-50 mb-4 flex items-center justify-center ${cat.color} group-hover:bg-blue-50 transition-colors`}>
                            {cat.icon}
                          </div>
                          <p className="text-sm font-black text-gray-800 group-hover:text-blue-600 transition-colors">{cat.name}</p>
                          <p className="text-xs text-gray-400 font-bold mt-1 tracking-tight">{cat.count} รายการ</p>
                        </div>
                      ))}
                      <div className="border-2 border-dashed border-gray-100 p-6 rounded-[32px] flex flex-col items-center justify-center text-gray-300 hover:border-blue-200 hover:text-blue-400 transition-all cursor-pointer">
                        <Plus size={32} strokeWidth={3} />
                        <p className="text-xs font-bold mt-2">เพิ่มหมวดหมู่</p>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Push Products (40%) */}
                  <div className="lg:col-span-5 space-y-6">
                    <div className="flex items-center justify-between px-2">
                       <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                         <div className="w-1.5 h-6 bg-orange-500 rounded-full"></div>
                         สินค้าแนะนำ (Push)
                       </h3>
                       <span className="px-3 py-1 bg-orange-50 text-orange-600 rounded-full text-[10px] font-black uppercase tracking-wider">Top Priority</span>
                    </div>

                    <div className="bg-white p-6 rounded-[32px] border border-gray-50 shadow-[0_8px_30px_rgb(0,0,0,0.02)]">
                      <div className="space-y-4">
                        {pushProducts.map(prod => (
                          <div key={prod.id} className="flex items-center gap-4 p-4 rounded-2xl hover:bg-gray-50 transition-all border border-transparent hover:border-gray-100">
                             <div className={`w-16 h-16 rounded-2xl ${prod.imageColor} flex items-center justify-center text-gray-400 font-black shadow-inner`}>
                               <ChefHat size={28} />
                             </div>
                             <div className="flex-1">
                               <p className="text-sm font-bold text-gray-800">{prod.name}</p>
                               <div className="flex items-center gap-2 mt-1">
                                  <span className="text-blue-600 font-black text-sm">฿{prod.price}</span>
                                  <div className="w-1 h-1 bg-gray-200 rounded-full"></div>
                                  <span className={`text-[10px] font-black uppercase ${prod.status === 'Active' ? 'text-emerald-500' : 'text-gray-400'}`}>
                                    {prod.status}
                                  </span>
                               </div>
                             </div>
                             <button className="p-2 text-gray-300 hover:text-blue-500 hover:bg-white hover:shadow-md rounded-xl transition-all">
                               <MoreHorizontal size={18} />
                             </button>
                          </div>
                        ))}
                      </div>
                      <button className="w-full mt-6 py-4 rounded-2xl bg-gray-50 text-xs font-bold text-gray-500 hover:bg-blue-600 hover:text-white transition-all">
                        ปรับปรุงรายการแนะนำ
                      </button>
                    </div>

                    <div className="bg-gradient-to-br from-blue-600 to-blue-700 p-8 rounded-[32px] text-white shadow-xl shadow-blue-100">
                       <div className="flex justify-between items-start mb-4">
                          <div className="p-2 bg-white/20 rounded-xl backdrop-blur-md">
                            <Smartphone size={20} />
                          </div>
                          <CheckCircle2 size={20} className="text-blue-200" />
                       </div>
                       <p className="text-blue-100 text-[11px] font-bold uppercase tracking-widest">สถานะหน้าขาย (POS)</p>
                       <h4 className="text-xl font-black mt-1">ออนไลน์และเชื่อมต่ออยู่</h4>
                       <p className="text-blue-200 text-xs mt-2 opacity-80 leading-relaxed">ข้อมูลหมวดหมู่และสินค้าแนะนำจะอัปเดตไปยัง Tablet ทุกเครื่องโดยอัตโนมัติ</p>
                    </div>
                  </div>
                </div>
              </PageWrapper>
            )}
          </div>
        </div>
      </main>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes fade-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-in { animation: fade-in 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
      `}} />
    </div>
  );
};

const SidebarItem = ({ icon, label, active = false, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-300 group relative ${
      active 
        ? 'bg-blue-50 text-blue-600 shadow-sm' 
        : 'text-gray-400 hover:bg-gray-50 hover:text-gray-600'
    }`}
  >
    {active && <div className="absolute left-0 w-1 h-5 bg-blue-600 rounded-r-full"></div>}
    <span className={`${active ? 'text-blue-600 scale-110' : 'text-gray-400 group-hover:text-gray-600'} transition-transform`}>
      {icon}
    </span>
    <span className={`text-[13px] font-bold ${active ? 'opacity-100' : 'opacity-80 group-hover:opacity-100'}`}>{label}</span>
  </button>
);

export default App;