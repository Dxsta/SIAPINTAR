import React, { useState, useEffect, useMemo } from 'react';
import Sidebar from './components/Sidebar';
import { 
  UserRole, 
  Product, 
  PurchaseOrder, 
  SalesOrder, 
  POStatus, 
  User, 
  InvoiceStatus,
  DashboardStats
} from './types';
import { generateFinancialReport } from './services/geminiService';
import { 
  CheckCircleIcon, 
  XCircleIcon, 
  ClockIcon, 
  BanknotesIcon,
  ExclamationTriangleIcon,
  ShieldCheckIcon
} from '@heroicons/react/24/solid';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';

// --- MOCK DATA ---
const INITIAL_PRODUCTS: Product[] = [
  { id: 'P001', name: 'Laptop Bisnis X1', sku: 'NB-001', price: 15000000, cost: 10000000, stock: 15, category: 'Electronics' },
  { id: 'P002', name: 'Kursi Ergonomis', sku: 'FUR-002', price: 2500000, cost: 1500000, stock: 4, category: 'Furniture' },
  { id: 'P003', name: 'Monitor 27"', sku: 'MON-003', price: 3000000, cost: 2000000, stock: 20, category: 'Electronics' },
];

const INITIAL_USERS: User[] = [
  { id: 'U001', name: 'Budi (Staf)', role: UserRole.STAFF, avatar: 'https://picsum.photos/100/100' },
  { id: 'U002', name: 'Siti (Manajer)', role: UserRole.MANAGER, avatar: 'https://picsum.photos/101/101' },
  { id: 'U003', name: 'Andi (Akuntan)', role: UserRole.ACCOUNTANT, avatar: 'https://picsum.photos/102/102' },
];

const App: React.FC = () => {
  // --- STATE ---
  const [currentView, setCurrentView] = useState('DASHBOARD');
  const [currentUser, setCurrentUser] = useState<User>(INITIAL_USERS[0]);
  
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>([]);
  const [aiAnalysis, setAiAnalysis] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState(false);

  // --- DERIVED STATS ---
  const stats: DashboardStats = useMemo(() => {
    return {
      totalRevenue: salesOrders.reduce((acc, curr) => acc + curr.totalAmount, 0),
      totalExpenditure: purchaseOrders
        .filter(p => p.status === POStatus.PAID)
        .reduce((acc, curr) => acc + curr.totalAmount, 0),
      pendingApprovals: purchaseOrders.filter(p => p.status === POStatus.PENDING_APPROVAL).length,
      lowStockCount: products.filter(p => p.stock < 5).length
    };
  }, [salesOrders, purchaseOrders, products]);

  // --- ACTIONS ---

  const handleCreateSalesOrder = (product: Product, quantity: number, customer: string) => {
    if (product.stock < quantity) {
      alert("Stok tidak mencukupi!");
      return;
    }
    const newSale: SalesOrder = {
      id: `SO-${Date.now().toString().slice(-4)}`,
      customerName: customer,
      date: new Date().toISOString().split('T')[0],
      items: [{
        productId: product.id,
        productName: product.name,
        quantity,
        unitPrice: product.price,
        total: product.price * quantity
      }],
      totalAmount: product.price * quantity,
      status: InvoiceStatus.PAID, // Simulating cash sale for simplicity
      soldBy: currentUser.id
    };

    setSalesOrders(prev => [newSale, ...prev]);
    setProducts(prev => prev.map(p => p.id === product.id ? { ...p, stock: p.stock - quantity } : p));
  };

  const handleCreatePR = (product: Product, quantity: number, supplier: string) => {
    const newPO: PurchaseOrder = {
      id: `PO-${Date.now().toString().slice(-4)}`,
      supplierId: 'SUP-001', // Mock
      supplierName: supplier,
      date: new Date().toISOString().split('T')[0],
      items: [{
        productId: product.id,
        productName: product.name,
        quantity,
        unitCost: product.cost,
        total: product.cost * quantity
      }],
      totalAmount: product.cost * quantity,
      status: POStatus.PENDING_APPROVAL,
      requestedBy: currentUser.id
    };
    setPurchaseOrders(prev => [newPO, ...prev]);
  };

  const handleApprovePO = (poId: string, approved: boolean) => {
    setPurchaseOrders(prev => prev.map(po => {
      if (po.id !== poId) return po;
      return {
        ...po,
        status: approved ? POStatus.APPROVED : POStatus.REJECTED,
        approvedBy: currentUser.id
      };
    }));
  };

  const handleReceiveGoods = (poId: string) => {
    // Simulate receiving report
    setPurchaseOrders(prev => prev.map(po => {
      if (po.id !== poId) return po;
      // In a real app, user enters what was actually received
      return {
        ...po,
        status: POStatus.RECEIVED,
        receivingReport: {
          date: new Date().toISOString().split('T')[0],
          receivedBy: currentUser.id,
          itemsReceived: po.items.map(i => ({ productId: i.productId, quantityReceived: i.quantity })),
          notes: "Barang diterima dalam kondisi baik."
        }
      };
    }));
    // Update Inventory
    const po = purchaseOrders.find(p => p.id === poId);
    if(po) {
        po.items.forEach(item => {
            setProducts(currProds => currProds.map(p => p.id === item.productId ? {...p, stock: p.stock + item.quantity} : p));
        });
    }
  };

  const handleUploadInvoice = (poId: string) => {
      // Simulate vendor invoice entry
       setPurchaseOrders(prev => prev.map(po => {
      if (po.id !== poId) return po;
      return {
        ...po,
        vendorInvoice: {
            invoiceNumber: `INV-${po.id}`,
            date: new Date().toISOString().split('T')[0],
            totalAmount: po.totalAmount // Assume perfect match for this demo
        }
      };
    }));
  }

  const handleThreeWayMatchAndPay = (poId: string) => {
      // Logic for 3-way match usually happens here automatically or manually.
      // We assume if Invoice and Receiving exist, Accountant can "Match & Pay"
      setPurchaseOrders(prev => prev.map(po => {
          if (po.id !== poId) return po;
          return { ...po, status: POStatus.PAID };
      }));
  };

  const runAnalysis = async () => {
    setLoadingAi(true);
    const report = await generateFinancialReport(stats, salesOrders, purchaseOrders);
    setAiAnalysis(report);
    setLoadingAi(false);
  };

  // --- RENDER HELPERS ---

  const renderBadge = (status: string) => {
    let color = 'bg-gray-100 text-gray-800';
    if (status === POStatus.APPROVED || status === POStatus.PAID || status === POStatus.MATCHED || status === InvoiceStatus.PAID) color = 'bg-green-100 text-green-800';
    if (status === POStatus.PENDING_APPROVAL) color = 'bg-yellow-100 text-yellow-800';
    if (status === POStatus.REJECTED) color = 'bg-red-100 text-red-800';
    if (status === POStatus.RECEIVED) color = 'bg-blue-100 text-blue-800';

    return <span className={`px-2 py-1 rounded-full text-xs font-semibold ${color}`}>{status.replace('_', ' ')}</span>;
  };

  // --- VIEWS ---

  const DashboardView = () => (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-800">Dashboard Eksekutif</h2>
      
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <div className="text-sm text-gray-500 mb-1">Total Pendapatan</div>
            <div className="text-2xl font-bold text-green-600">Rp {stats.totalRevenue.toLocaleString()}</div>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <div className="text-sm text-gray-500 mb-1">Total Pengeluaran</div>
            <div className="text-2xl font-bold text-red-600">Rp {stats.totalExpenditure.toLocaleString()}</div>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <div className="text-sm text-gray-500 mb-1">Pending Approval</div>
            <div className="text-2xl font-bold text-yellow-600">{stats.pendingApprovals}</div>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <div className="text-sm text-gray-500 mb-1">Stok Rendah</div>
            <div className="text-2xl font-bold text-orange-600">{stats.lowStockCount}</div>
        </div>
      </div>

      {/* Charts */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-96">
        <h3 className="text-lg font-semibold mb-4">Tren Transaksi</h3>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={[
              { name: 'Revenue', amount: stats.totalRevenue },
              { name: 'Expenditure', amount: stats.totalExpenditure }
            ]}
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip formatter={(value) => `Rp ${value.toLocaleString()}`} />
            <Legend />
            <Bar dataKey="amount" fill="#3b82f6" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );

  const RevenueView = () => {
    const [selectedProduct, setSelectedProduct] = useState(products[0].id);
    const [qty, setQty] = useState(1);
    const [customer, setCustomer] = useState('Pelanggan Umum');

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                 <h2 className="text-2xl font-bold text-gray-800">Siklus Pendapatan</h2>
                 {currentUser.role === UserRole.STAFF && (
                     <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm">Mode Input Penjualan</span>
                 )}
            </div>

            {/* Sales Input Form - Only Staff */}
            {currentUser.role === UserRole.STAFF && (
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <h3 className="text-lg font-semibold mb-4">Input Pesanan Penjualan (Sales Order)</h3>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Produk</label>
                            <select 
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm p-2 border"
                                value={selectedProduct}
                                onChange={(e) => setSelectedProduct(e.target.value)}
                            >
                                {products.map(p => (
                                    <option key={p.id} value={p.id}>{p.name} (Stok: {p.stock})</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Kuantitas</label>
                            <input 
                                type="number" 
                                min="1"
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm p-2 border"
                                value={qty}
                                onChange={(e) => setQty(parseInt(e.target.value))}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Nama Pelanggan</label>
                            <input 
                                type="text"
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm p-2 border"
                                value={customer}
                                onChange={(e) => setCustomer(e.target.value)}
                            />
                        </div>
                        <button 
                            onClick={() => {
                                const prod = products.find(p => p.id === selectedProduct);
                                if(prod) handleCreateSalesOrder(prod, qty, customer);
                            }}
                            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition"
                        >
                            Buat Faktur
                        </button>
                    </div>
                </div>
            )}

            {/* Sales List */}
             <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 bg-gray-50">
                    <h3 className="font-semibold text-gray-700">Riwayat Penjualan</h3>
                </div>
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tanggal</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Pelanggan</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {salesOrders.length === 0 && (
                            <tr><td colSpan={5} className="px-6 py-4 text-center text-gray-500">Belum ada data penjualan.</td></tr>
                        )}
                        {salesOrders.map(so => (
                            <tr key={so.id}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{so.id}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{so.date}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{so.customerName}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">Rp {so.totalAmount.toLocaleString()}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{renderBadge(so.status)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
             </div>
        </div>
    );
  };

  const ExpenditureView = () => {
    const [selectedProduct, setSelectedProduct] = useState(products[0].id);
    const [qty, setQty] = useState(10);
    const [supplier, setSupplier] = useState('PT. Sumber Makmur');

    // Filter POs based on role (optional, but good for focus)
    // Managers see pending approvals first. Accountants see Matched/Received.
    const sortedPOs = [...purchaseOrders].sort((a,b) => {
        if (a.status === POStatus.PENDING_APPROVAL) return -1;
        return 1;
    });

    return (
        <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-800">Siklus Pengeluaran (Procure-to-Pay)</h2>

             {/* PR Form - Staff Only */}
             {currentUser.role === UserRole.STAFF && (
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 border-l-4 border-l-blue-500">
                    <h3 className="text-lg font-semibold mb-4">Buat Permintaan Pembelian (Purchase Requisition)</h3>
                    <div className="flex gap-4 items-end flex-wrap">
                        <div className="flex-1 min-w-[200px]">
                            <label className="block text-sm font-medium text-gray-700">Barang</label>
                            <select 
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm p-2 border"
                                value={selectedProduct}
                                onChange={(e) => setSelectedProduct(e.target.value)}
                            >
                                {products.map(p => (
                                    <option key={p.id} value={p.id}>{p.name} (Biaya: Rp {p.cost.toLocaleString()})</option>
                                ))}
                            </select>
                        </div>
                        <div className="w-24">
                            <label className="block text-sm font-medium text-gray-700">Qty</label>
                            <input type="number" className="mt-1 block w-full rounded-md border-gray-300 shadow-sm p-2 border" value={qty} onChange={e => setQty(Number(e.target.value))} />
                        </div>
                        <div className="flex-1 min-w-[200px]">
                            <label className="block text-sm font-medium text-gray-700">Supplier</label>
                            <input type="text" className="mt-1 block w-full rounded-md border-gray-300 shadow-sm p-2 border" value={supplier} onChange={e => setSupplier(e.target.value)} />
                        </div>
                        <button 
                             onClick={() => {
                                const prod = products.find(p => p.id === selectedProduct);
                                if(prod) handleCreatePR(prod, qty, supplier);
                            }}
                            className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 transition"
                        >
                            Ajukan PR
                        </button>
                    </div>
                </div>
            )}

            {/* Transactions List */}
            <div className="space-y-4">
                {sortedPOs.map(po => (
                    <div key={po.id} className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
                        <div className="p-4 flex justify-between items-start bg-gray-50 border-b border-slate-100">
                            <div>
                                <div className="font-bold text-lg text-gray-800">{po.id} <span className="text-gray-400 font-normal">| {po.date}</span></div>
                                <div className="text-sm text-gray-500">Supplier: {po.supplierName} | Pemohon: {INITIAL_USERS.find(u => u.id === po.requestedBy)?.name}</div>
                            </div>
                            <div className="text-right">
                                <div className="font-bold text-gray-800">Rp {po.totalAmount.toLocaleString()}</div>
                                <div className="mt-1">{renderBadge(po.status)}</div>
                            </div>
                        </div>
                        
                        <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-6">
                            {/* 1. PO Detail */}
                            <div className="text-sm">
                                <h4 className="font-semibold text-gray-700 mb-2 border-b pb-1">Detail Barang</h4>
                                {po.items.map((item, idx) => (
                                    <div key={idx} className="flex justify-between">
                                        <span>{item.productName} x {item.quantity}</span>
                                        <span>@ {item.unitCost.toLocaleString()}</span>
                                    </div>
                                ))}
                            </div>

                            {/* 2. Receiving & Invoice Status (Visualizing 3-Way Match) */}
                            <div className="text-sm col-span-2">
                                <h4 className="font-semibold text-gray-700 mb-2 border-b pb-1">Status Kontrol & 3-Way Match</h4>
                                <div className="flex space-x-8">
                                    {/* Step 1: Approval */}
                                    <div className="flex flex-col items-center">
                                        <span className="text-xs text-gray-500 mb-1">Approval Manajer</span>
                                        {po.status === POStatus.PENDING_APPROVAL ? (
                                             currentUser.role === UserRole.MANAGER ? (
                                                <div className="flex space-x-2">
                                                    <button onClick={() => handleApprovePO(po.id, true)} className="bg-green-600 text-white text-xs px-2 py-1 rounded">Setuju</button>
                                                    <button onClick={() => handleApprovePO(po.id, false)} className="bg-red-600 text-white text-xs px-2 py-1 rounded">Tolak</button>
                                                </div>
                                             ) : <span className="text-xs text-yellow-600 italic">Menunggu Manajer</span>
                                        ) : po.status === POStatus.REJECTED ? (
                                            <XCircleIcon className="w-6 h-6 text-red-500" />
                                        ) : (
                                            <CheckCircleIcon className="w-6 h-6 text-green-500" />
                                        )}
                                    </div>

                                    {/* Step 2: Receiving */}
                                    <div className="flex flex-col items-center">
                                         <span className="text-xs text-gray-500 mb-1">Penerimaan Barang</span>
                                         {po.status === POStatus.APPROVED ? (
                                             currentUser.role === UserRole.STAFF ? (
                                                 <button onClick={() => handleReceiveGoods(po.id)} className="bg-blue-600 text-white text-xs px-2 py-1 rounded">Terima Barang</button>
                                             ) : <span className="text-xs text-gray-400 italic">Menunggu Barang</span>
                                         ) : po.receivingReport ? (
                                             <div className="text-center">
                                                 <CheckCircleIcon className="w-6 h-6 text-green-500 mx-auto" />
                                                 <span className="text-[10px] text-gray-500">Diterima: {po.receivingReport.date}</span>
                                             </div>
                                         ) : <span className="w-6 h-6 block bg-gray-200 rounded-full"></span>}
                                    </div>

                                    {/* Step 3: Invoice */}
                                    <div className="flex flex-col items-center">
                                        <span className="text-xs text-gray-500 mb-1">Faktur Supplier</span>
                                        {po.receivingReport && !po.vendorInvoice ? (
                                            currentUser.role === UserRole.ACCOUNTANT ? (
                                                 <button onClick={() => handleUploadInvoice(po.id)} className="bg-purple-600 text-white text-xs px-2 py-1 rounded">Input Faktur</button>
                                            ) : <span className="text-xs text-gray-400">Menunggu Akuntan</span>
                                        ) : po.vendorInvoice ? (
                                             <div className="text-center">
                                                 <CheckCircleIcon className="w-6 h-6 text-green-500 mx-auto" />
                                                 <span className="text-[10px] text-gray-500">{po.vendorInvoice.invoiceNumber}</span>
                                             </div>
                                        ) : <span className="w-6 h-6 block bg-gray-200 rounded-full"></span>}
                                    </div>

                                    {/* Step 4: Payment (Final) */}
                                    <div className="flex flex-col items-center border-l pl-8">
                                        <span className="text-xs text-gray-500 mb-1 font-bold">PEMBAYARAN</span>
                                        {po.vendorInvoice && po.receivingReport && po.status !== POStatus.PAID ? (
                                            currentUser.role === UserRole.ACCOUNTANT ? (
                                                <button onClick={() => handleThreeWayMatchAndPay(po.id)} className="bg-emerald-600 text-white font-bold text-xs px-3 py-1 rounded shadow-lg animate-pulse">
                                                    MATCH & PAY
                                                </button>
                                            ) : <span className="text-xs text-gray-400">Menunggu Pembayaran</span>
                                        ) : po.status === POStatus.PAID ? (
                                            <div className="flex items-center text-green-600 font-bold text-xs">
                                                <BanknotesIcon className="w-4 h-4 mr-1" /> LUNAS
                                            </div>
                                        ) : <span className="w-6 h-6 block bg-gray-200 rounded-full"></span>}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
                {sortedPOs.length === 0 && (
                     <div className="text-center py-10 text-gray-500">Belum ada transaksi pembelian.</div>
                )}
            </div>
        </div>
    );
  };

  const ReportsView = () => (
    <div className="space-y-6">
       <h2 className="text-2xl font-bold text-gray-800">Laporan & Analisis Cerdas</h2>
       
       <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-xl p-6 text-white shadow-lg">
           <div className="flex items-start justify-between">
               <div>
                   <h3 className="text-xl font-bold mb-2 flex items-center">
                       <ShieldCheckIcon className="w-6 h-6 mr-2" />
                       Asisten Analis Keuangan (Gemini AI)
                   </h3>
                   <p className="text-blue-100 max-w-2xl">
                       Hasilkan analisis naratif otomatis berdasarkan data real-time siklus pendapatan, pengeluaran, dan tingkat persediaan. 
                       Mendukung pengambilan keputusan manajerial yang cepat.
                   </p>
               </div>
               <button 
                onClick={runAnalysis}
                disabled={loadingAi}
                className="bg-white text-blue-700 px-6 py-3 rounded-lg font-bold hover:bg-blue-50 transition shadow-md disabled:opacity-50"
               >
                   {loadingAi ? 'Sedang Menganalisa...' : 'Buat Analisis Sekarang'}
               </button>
           </div>
       </div>

       {aiAnalysis && (
           <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 prose prose-slate max-w-none">
               <h3 className="text-gray-900 border-b pb-2 mb-4">Hasil Analisis Eksekutif</h3>
               <div dangerouslySetInnerHTML={{ __html: aiAnalysis.replace(/\n/g, '<br/>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }} />
           </div>
       )}

       <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
           <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
               <h3 className="font-bold text-gray-700 mb-4">Ringkasan Stok Inventaris</h3>
               <ul className="divide-y divide-gray-100">
                   {products.map(p => (
                       <li key={p.id} className="py-3 flex justify-between items-center">
                           <div>
                               <span className="font-medium text-gray-800">{p.name}</span>
                               <span className="text-xs text-gray-500 block">SKU: {p.sku}</span>
                           </div>
                           <div className={`px-3 py-1 rounded-full text-xs font-bold ${p.stock < 5 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                               Stok: {p.stock}
                           </div>
                       </li>
                   ))}
               </ul>
           </div>
       </div>
    </div>
  );

  const MasterDataView = () => (
      <div className="space-y-6">
          <h2 className="text-2xl font-bold text-gray-800">Master Data Produk</h2>
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nama Produk</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Kategori</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Harga Beli</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Harga Jual</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Stok Saat Ini</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {products.map(p => (
                            <tr key={p.id}>
                                <td className="px-6 py-4 text-sm font-medium text-gray-900">{p.name}</td>
                                <td className="px-6 py-4 text-sm text-gray-500">{p.category}</td>
                                <td className="px-6 py-4 text-sm text-gray-500">Rp {p.cost.toLocaleString()}</td>
                                <td className="px-6 py-4 text-sm text-gray-500">Rp {p.price.toLocaleString()}</td>
                                <td className="px-6 py-4 text-sm text-gray-900">{p.stock}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
          </div>
      </div>
  );

  // --- MAIN LAYOUT ---

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <Sidebar currentView={currentView} onChangeView={setCurrentView} />

      {/* Main Content Area */}
      <div className="ml-64 flex-1 flex flex-col h-screen overflow-hidden">
        
        {/* Top Header / Role Switcher */}
        <header className="bg-white border-b border-gray-200 h-16 flex items-center justify-between px-8 shadow-sm z-10">
            <h1 className="text-gray-500 text-sm">SIA Terintegrasi &gt; <span className="font-semibold text-gray-800">{currentView.replace('_', ' ')}</span></h1>
            
            <div className="flex items-center space-x-4">
                <div className="text-right">
                    <div className="text-xs text-gray-400">Login Sebagai (Simulasi)</div>
                    <select 
                        className="text-sm font-bold text-gray-800 border-none bg-transparent focus:ring-0 cursor-pointer text-right"
                        value={currentUser.id}
                        onChange={(e) => {
                            const u = INITIAL_USERS.find(u => u.id === e.target.value);
                            if (u) setCurrentUser(u);
                        }}
                    >
                        {INITIAL_USERS.map(u => (
                            <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                    </select>
                </div>
                <img src={currentUser.avatar} alt="Avatar" className="w-10 h-10 rounded-full border border-gray-200" />
            </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto p-8">
            <div className="max-w-7xl mx-auto">
                {currentView === 'DASHBOARD' && <DashboardView />}
                {currentView === 'REVENUE' && <RevenueView />}
                {currentView === 'EXPENDITURE' && <ExpenditureView />}
                {currentView === 'INVENTORY' && <MasterDataView />}
                {currentView === 'REPORTS' && <ReportsView />}
            </div>
        </main>

      </div>
    </div>
  );
};

export default App;
