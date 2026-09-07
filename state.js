// Rebuilds "current truth" (product + warranty status) by replaying the
// immutable chain in order. Nothing here writes to the chain — it only reads.
function buildStateFromChain(chain) {
  const products = {}; // productId -> derived state

  for (const block of chain) {
    const { type, productId, payload } = block.data;
    if (!productId) continue;

    if (!products[productId]) {
      products[productId] = {
        productId,
        productName: null,
        brand: null,
        modelNumber: null,
        manufacturerId: null,
        warrantyPeriodMonths: null,

        // set once the unit is actually sold (WARRANTY_ACTIVATED)
        warrantyId: null,
        serialNumber: null,
        currentOwnerId: null,           // internal actor id (used for permission checks)
        warrantyStatus: 'NOT_ACTIVATED',
        purchaseDate: null,
        warrantyStartDate: null,
        warrantyEndDate: null,
        invoiceNumber: null,
        invoiceHash: null,

        customer: {
          name: null, email: null, phone: null, address: null, wallet: null,
        },
        retailer: {
          id: null, name: null, phone: null,
        },

        serviceHistory: [],
        claims: [],
        ownershipHistory: [],
      };
    }

    const p = products[productId];

    switch (type) {
      case 'PRODUCT_REGISTERED':
        p.productName = payload.productName;
        p.brand = payload.brand;
        p.modelNumber = payload.modelNumber;
        p.manufacturerId = block.data.actorId;
        p.warrantyPeriodMonths = payload.warrantyPeriodMonths;
        if (payload.customerEmail) {
          p.currentOwnerId = payload.customerEmail;
          p.customer.email = payload.customerEmail;
        }
        if (payload.serialNumber) p.serialNumber = payload.serialNumber;
        break;

      case 'WARRANTY_ACTIVATED': {
        p.warrantyStatus = 'ACTIVE';
        p.warrantyId = payload.warrantyId;
        p.serialNumber = payload.serialNumber;
        p.currentOwnerId = payload.customerEmail; // used internally to check "who owns this"
        const startDate = payload.purchaseDate ? new Date(payload.purchaseDate) : new Date(block.data.timestamp);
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
        break;

      case 'OWNERSHIP_TRANSFER':
        p.ownershipHistory.push({
          from: payload.fromCustomerEmail,
          to: payload.toCustomerEmail,
          date: block.timestamp,
          blockHash: block.hash,
        });
        p.currentOwnerId = payload.toCustomerEmail;
        break;
    }

    // Auto-expire check
    if (p.warrantyStatus === 'ACTIVE' && p.warrantyEndDate && new Date(p.warrantyEndDate) < new Date()) {
      p.warrantyStatus = 'EXPIRED';
    }
  }

  return products;
}

module.exports = { buildStateFromChain };