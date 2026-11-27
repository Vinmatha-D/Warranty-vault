import { Block } from './Blockchain';

export interface IProductState {
  productId: string;
  productName: string | null;
  brand: string | null;
  modelNumber: string | null;
  manufacturerId: string | null;
  warrantyPeriodMonths: number | null;
  warrantyId: string | null;
  serialNumber: string | null;
  currentOwnerId: string | null;
  currentOwnerWallet: string | null;
  warrantyStatus: 'NOT_ACTIVATED' | 'ACTIVE' | 'EXPIRED' | 'CLAIMED' | 'TRANSFERRED';
  imageUrl?: string | null;
  purchaseDate: string | null;
  warrantyStartDate: string | null;
  warrantyEndDate: string | null;
  invoiceNumber: string | null;
  invoiceHash: string | null;
  customer: {
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    wallet?: string | null;
  };
  retailer: {
    id?: string | null;
    name?: string | null;
    phone?: string | null;
  };
  serviceHistory: any[];
  claims: any[];
  ownershipHistory: any[];
}

export function buildStateFromChain(chain: Block[]): Record<string, IProductState> {
  const products: Record<string, IProductState> = {};

  for (const block of chain) {
    const rawPid: any = block.data.productId;
    let { type, payload } = block.data;
    let productId = rawPid;
    if (!productId && payload) {
      productId = payload.productId || payload.modelNumber || null;
    }

    let targetId = typeof productId === 'string' ? productId : null;
    if (!targetId && rawPid && typeof rawPid === 'object' && rawPid.hash) {
      // Find matching product by indexed hash or payload serial/email
      const matched = Object.values(products).find(p =>
        (p.serialNumber && payload?.serialNumber && p.serialNumber === payload.serialNumber) ||
        (p.customer?.email && payload?.fromCustomerEmail && p.customer.email.toLowerCase() === payload.fromCustomerEmail.toLowerCase()) ||
        (p.currentOwnerId && payload?.fromCustomerEmail && p.currentOwnerId.toLowerCase() === payload.fromCustomerEmail.toLowerCase())
      );
      if (matched) targetId = matched.productId;
    }

    if (!targetId) continue;

    if (!products[targetId]) {
      products[targetId] = {
        productId: targetId,
        productName: null,
        brand: null,
        modelNumber: null,
        manufacturerId: null,
        warrantyPeriodMonths: null,
        warrantyId: null,
        serialNumber: null,
        currentOwnerId: null,
        currentOwnerWallet: null,
        warrantyStatus: 'NOT_ACTIVATED',
        imageUrl: null,
        purchaseDate: null,
        warrantyStartDate: null,
        warrantyEndDate: null,
        invoiceNumber: null,
        invoiceHash: null,
        customer: { name: null, email: null, phone: null, address: null, wallet: null },
        retailer: { id: null, name: null, phone: null },
        serviceHistory: [],
        claims: [],
        ownershipHistory: [],
      };
    }

    const p = products[targetId];

    switch (type) {
      case 'PRODUCT_REGISTERED': {
        p.productName = payload.productName;
        p.brand = payload.brand;
        p.modelNumber = payload.modelNumber;
        p.manufacturerId = block.data.actorId || null;
        p.warrantyPeriodMonths = payload.warrantyPeriodMonths || 24;
        if (payload.customerEmail) {
          p.currentOwnerId = payload.customerEmail;
          p.customer.email = payload.customerEmail;
        }
        if (payload.customerWallet) {
          p.currentOwnerWallet = payload.customerWallet;
          p.customer.wallet = payload.customerWallet;
        }
        if (payload.serialNumber) p.serialNumber = payload.serialNumber;
        if (payload.imageUrl) p.imageUrl = payload.imageUrl;

        p.warrantyStatus = 'ACTIVE';
        const startDate = payload?.purchaseDate ? new Date(payload.purchaseDate) : new Date(block.timestamp);
        const purchaseDateObj = isNaN(startDate.getTime()) ? new Date(block.timestamp) : startDate;
        if (!p.purchaseDate) p.purchaseDate = purchaseDateObj.toISOString();
        if (!p.warrantyStartDate) p.warrantyStartDate = purchaseDateObj.toISOString();

        if (!p.warrantyEndDate) {
          const expiry = new Date(purchaseDateObj);
          expiry.setMonth(expiry.getMonth() + (p.warrantyPeriodMonths || 24));
          p.warrantyEndDate = expiry.toISOString();
        }
        break;
      }

      case 'WARRANTY_ACTIVATED': {
        p.warrantyStatus = 'ACTIVE';
        p.warrantyId = payload.warrantyId;
        p.serialNumber = payload.serialNumber;
        p.currentOwnerId = payload.customerEmail || payload.customerWallet;
        p.currentOwnerWallet = payload.customerWallet || payload.customerEmail;
        const startDate = payload.purchaseDate ? new Date(payload.purchaseDate) : new Date(block.timestamp);
        const purchaseDateObj = isNaN(startDate.getTime()) ? new Date() : startDate;
        p.purchaseDate = purchaseDateObj.toISOString();
        p.warrantyStartDate = purchaseDateObj.toISOString();

        const expiry = new Date(purchaseDateObj);
        expiry.setMonth(expiry.getMonth() + (p.warrantyPeriodMonths || 24));
        p.warrantyEndDate = expiry.toISOString();

        p.invoiceNumber = payload.invoiceNumber;
        p.invoiceHash = payload.invoiceHash;

        p.customer = {
          name: payload.customerName,
          email: payload.customerEmail,
          phone: payload.customerPhone,
          address: payload.customerAddress,
          wallet: payload.customerWallet,
        };
        p.retailer = {
          id: block.data.actorId,
          name: payload.retailerName,
          phone: payload.retailerPhone,
        };
        break;
      }

      case 'SERVICE_RECORD':
        p.serviceHistory.push({
          serviceCenterId: block.data.actorId,
          description: payload.description,
          date: payload.date,
          blockHash: block.hash,
        });
        break;

      case 'WARRANTY_CLAIM':
        p.claims.push({
          customerId: block.data.actorId,
          issueDescription: payload.issueDescription,
          date: block.timestamp,
          blockHash: block.hash,
        });
        p.warrantyStatus = 'CLAIMED';
        break;

      case 'OWNERSHIP_TRANSFER':
        p.ownershipHistory.push({
          fromEmail: payload.fromCustomerEmail,
          fromWallet: payload.fromCustomerWallet,
          toEmail: payload.toCustomerEmail,
          toWallet: payload.toCustomerWallet,
          date: block.timestamp,
          blockHash: block.hash,
        });
        if (payload.toCustomerEmail) p.currentOwnerId = payload.toCustomerEmail;
        if (payload.toCustomerWallet) p.currentOwnerWallet = payload.toCustomerWallet;
        if (!p.customer) p.customer = {};
        if (payload.toCustomerEmail) p.customer.email = payload.toCustomerEmail;
        if (payload.toCustomerWallet) p.customer.wallet = payload.toCustomerWallet;
        p.warrantyStatus = 'TRANSFERRED';
        break;
    }

    if (payload && (payload.isClaimed === true || payload.isClaimed === 'true')) {
      p.warrantyStatus = 'CLAIMED';
    }

    if (p.warrantyStatus === 'ACTIVE' && p.warrantyEndDate && new Date(p.warrantyEndDate) < new Date()) {
      p.warrantyStatus = 'EXPIRED';
    }
  }

  return products;
}
