// Enums
export enum UserRole {
  STAFF = 'STAFF', // Requestor, Sales Input
  MANAGER = 'MANAGER', // Approver
  ACCOUNTANT = 'ACCOUNTANT' // Finance, Reporting, 3-Way Match
}

export enum TransactionType {
  REVENUE = 'REVENUE',
  EXPENDITURE = 'EXPENDITURE'
}

export enum POStatus {
  DRAFT = 'DRAFT', // Created by Staff
  PENDING_APPROVAL = 'PENDING_APPROVAL', // Waiting for Manager
  APPROVED = 'APPROVED', // Approved by Manager
  REJECTED = 'REJECTED', // Rejected by Manager
  RECEIVED = 'RECEIVED', // Goods Received
  MATCHED = 'MATCHED', // 3-Way Matched by Accountant
  PAID = 'PAID' // Paid by Accountant
}

export enum InvoiceStatus {
  UNPAID = 'UNPAID',
  PAID = 'PAID'
}

// Data Models
export interface User {
  id: string;
  name: string;
  role: UserRole;
  avatar: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  price: number; // Selling price
  cost: number; // Buying cost
  stock: number;
  category: string;
}

export interface Supplier {
  id: string;
  name: string;
  email: string;
  paymentTerms: string;
}

export interface PurchaseOrder {
  id: string;
  supplierId: string;
  supplierName: string;
  date: string;
  items: {
    productId: string;
    productName: string;
    quantity: number;
    unitCost: number;
    total: number;
  }[];
  totalAmount: number;
  status: POStatus;
  requestedBy: string; // User ID
  approvedBy?: string; // User ID
  receivingReport?: {
    date: string;
    receivedBy: string;
    itemsReceived: { productId: string; quantityReceived: number }[];
    notes: string;
  };
  vendorInvoice?: {
    invoiceNumber: string;
    date: string;
    totalAmount: number;
  };
}

export interface SalesOrder {
  id: string;
  customerName: string;
  date: string;
  items: {
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }[];
  totalAmount: number;
  status: InvoiceStatus;
  soldBy: string;
}

// Stats for Dashboard
export interface DashboardStats {
  totalRevenue: number;
  totalExpenditure: number;
  pendingApprovals: number;
  lowStockCount: number;
}
