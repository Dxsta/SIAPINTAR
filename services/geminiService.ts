import { GoogleGenAI } from "@google/genai";
import { DashboardStats, SalesOrder, PurchaseOrder } from "../types";

const getAiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found");
  }
  return new GoogleGenAI({ apiKey });
};

export const generateFinancialReport = async (
  stats: DashboardStats,
  recentSales: SalesOrder[],
  recentPurchases: PurchaseOrder[]
): Promise<string> => {
  try {
    const ai = getAiClient();
    
    // Construct a summarized context to avoid token limits
    const salesSummary = recentSales.slice(0, 5).map(s => `${s.date}: Sold to ${s.customerName} (${s.totalAmount})`).join('\n');
    const purchaseSummary = recentPurchases.slice(0, 5).map(p => `${p.date}: Bought from ${p.supplierName} (${p.totalAmount}) - Status: ${p.status}`).join('\n');

    const prompt = `
      Anda adalah Analis Keuangan Senior untuk sebuah sistem ERP.
      
      Analisa data berikut:
      - Total Pendapatan: Rp ${stats.totalRevenue.toLocaleString()}
      - Total Pengeluaran: Rp ${stats.totalExpenditure.toLocaleString()}
      - Persetujuan Pending: ${stats.pendingApprovals}
      - Item Stok Rendah: ${stats.lowStockCount}

      Sampel Penjualan Terakhir:
      ${salesSummary}

      Sampel Pembelian Terakhir:
      ${purchaseSummary}

      Berikan ringkasan eksekutif singkat (maksimal 3 paragraf) dalam Bahasa Indonesia.
      1. Berikan sentimen kesehatan arus kas.
      2. Soroti risiko potensial (misal: stok rendah atau banyak pengeluaran tertunda).
      3. Rekomendasi tindakan untuk manajer.
      
      Gunakan format Markdown.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return response.text || "Gagal menghasilkan laporan.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Maaf, terjadi kesalahan saat menghubungi asisten AI. Pastikan API Key valid.";
  }
};
