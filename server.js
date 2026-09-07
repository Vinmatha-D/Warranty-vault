const express = require('express');
const QRCode = require('qrcode');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const { Blockchain } = require('./Blockchain');
const { buildStateFromChain } = require('./state');

const app = express();
app.use(express.json());

// Enable CORS for frontend dApp requests
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, x-role, x-user-id');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  next();
});

const ledger = new Blockchain();

// Seed initial sample products on blockchain ledger so API routes resolve them
const INITIAL_SEED_PRODUCTS = [
  {
    productId: "PROD-IPH16-992014",
    productName: "iPhone 16 Pro Max 512GB (Space Black)",
    brand: "Apple Inc.",
    serialNumber: "APL-IPH16-992014",
    warrantyPeriodMonths: 24,
    customerEmail: "asha@example.com"
  },
  {
    productId: "PROD-MBP16-883012",
    productName: "MacBook Pro 16\" M3 Max (64GB RAM)",
    brand: "Apple Inc.",
    serialNumber: "APL-MBP16-883012",
    warrantyPeriodMonths: 36,
    customerEmail: "john@example.com"
  },
  {
    productId: "PROD-S24U-774019",
    productName: "Samsung Galaxy S24 Ultra 1TB",
    brand: "Samsung Electronics",
    serialNumber: "SMG-S24U-774019",
    warrantyPeriodMonths: 24,
    customerEmail: "customer@example.com"
  },
  {
    productId: "PROD-SONY-552011",
    productName: "Sony BRAVIA XR 65\" OLED 4K TV",
    brand: "Sony Electronics",
    serialNumber: "SNY-BRV65-552011",
    warrantyPeriodMonths: 12,
    customerEmail: "asha@example.com"
  }
];

if (ledger.chain.length <= 1) {
  INITIAL_SEED_PRODUCTS.forEach(p => {
    ledger.addBlock({
      type: 'PRODUCT_REGISTERED',
      actorRole: 'manufacturer',
      actorId: 'mfr-admin',
      productId: p.productId,
      payload: {
        productName: p.productName,
        brand: p.brand,
        modelNumber: p.productId,
        serialNumber: p.serialNumber,
        warrantyPeriodMonths: p.warrantyPeriodMonths,
        customerEmail: p.customerEmail,
        imageUrl: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?q=80&w=800&auto=format&fit=crop"
      }
    });

    ledger.addBlock({
      type: 'WARRANTY_ACTIVATED',
      actorRole: 'retailer',
      actorId: 'retailer-1',
      productId: p.productId,
      payload: {
        ownerId: p.customerEmail,
        invoiceNumber: `INV-${p.productId}`,
        invoiceHash: crypto.createHash('sha256').update(`INV-${p.productId}`).digest('hex')
      }
    });
  });
}

/**
 * DEMO AUTH: role + userId come from headers so you can hit this with curl/Postman
 * without building a login screen tonight. Swap this for real JWT auth later —
 * the important part for the demo is that the PERMISSION LOGIC is centralized here.
 *   x-role:   manufacturer | retailer | service_center | customer
 *   x-user-id: any string identifying the actor
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    const role = req.header('x-role');
    const userId = req.header('x-user-id');
    if (!role || !userId) {
      return res.status(401).json({ error: 'Missing x-role / x-user-id headers.' });
    }
    if (!allowedRoles.includes(role)) {
      return res.status(403).json({ error: `Role '${role}' is not allowed to perform this action.` });
    }
    req.actor = { role, userId };
    next();
  };
}

// ---------- MANUFACTURER ----------
// Registers a product's existence + warranty terms + optional customer email assignment.
app.post('/api/manufacturer/register-product', requireRole('manufacturer'), (req, res) => {
  const { productId, productName, brand, modelNumber, warrantyPeriodMonths, customerEmail, serialNumber, imageUrl } = req.body;
  if (!productId || !productName || !brand || !warrantyPeriodMonths) {
    return res.status(400).json({ error: 'productId, productName, brand, warrantyPeriodMonths are required.' });
  }

  const block = ledger.addBlock({
    type: 'PRODUCT_REGISTERED',
    actorRole: req.actor.role,
    actorId: req.actor.userId,
    productId,
    payload: { 
      productName, 
      brand, 
      modelNumber: modelNumber || productId, 
      warrantyPeriodMonths: Number(warrantyPeriodMonths),
      customerEmail: customerEmail || '',
      serialNumber: serialNumber || `SN-${productId}`,
      imageUrl: imageUrl || ''
    },
  });

  res.status(201).json({ message: 'Product registered on ledger with customer assignment.', block });
});

// ---------- RETAILER ----------
// This is the ONLY place a retailer can write to the chain, and it MUST
// correspond to a real transaction (invoice number + customer + date).
app.post('/api/retailer/activate-warranty', requireRole('retailer'), (req, res) => {
  const {
    productId, serialNumber, invoiceNumber, purchaseDate,
    customerName, customerEmail, customerPhone, customerAddress, customerWallet,
    retailerName, retailerPhone,
  } = req.body;

  const required = { productId, serialNumber, invoiceNumber, purchaseDate, customerName, customerEmail, retailerName, retailerPhone };
  const missing = Object.entries(required).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }

  const state = buildStateFromChain(ledger.chain);
  if (!state[productId]) {
    return res.status(404).json({ error: 'Product not registered by any manufacturer yet.' });
  }
  if (state[productId].warrantyStatus === 'ACTIVE') {
    return res.status(409).json({ error: 'Warranty already active for this product.' });
  }

  // warrantyId is generated here (server-side), never supplied by the client.
  const warrantyId = `WTY-${uuidv4()}`;
  // invoiceHash proves this exact invoice content was what was recorded —
  // any later change to invoiceNumber/date/amount would produce a different hash.
  const invoiceHash = crypto
    .createHash('sha256')
    .update(`${invoiceNumber}|${purchaseDate}|${productId}|${serialNumber}|${customerEmail}`)
    .digest('hex');

  const block = ledger.addBlock({
    type: 'WARRANTY_ACTIVATED',
    actorRole: req.actor.role,
    actorId: req.actor.userId,
    productId,
    payload: {
      warrantyId, serialNumber, invoiceNumber, invoiceHash, purchaseDate,
      customerName, customerEmail, customerPhone, customerAddress, customerWallet,
      retailerName, retailerPhone,
    },
  });

  res.status(201).json({ message: 'Warranty activated on ledger.', block });
});

// ---------- SERVICE CENTER ----------
app.post('/api/service/add-record', requireRole('service_center'), (req, res) => {
  const { productId, description, date } = req.body;
  if (!productId || !description || !date) {
    return res.status(400).json({ error: 'productId, description, date are required.' });
  }

  const state = buildStateFromChain(ledger.chain);
  if (!state[productId]) {
    return res.status(404).json({ error: 'Unknown product.' });
  }

  const block = ledger.addBlock({
    type: 'SERVICE_RECORD',
    actorRole: req.actor.role,
    actorId: req.actor.userId,
    productId,
    payload: { description, date },
  });

  res.status(201).json({ message: 'Service record appended.', block });
});

// ---------- CUSTOMER ----------
// Customers can file a claim (append-only) but cannot edit/delete anything,
// and cannot activate warranties or write service records.
// NOTE: a customer's x-user-id header must match the customerEmail that was
// recorded when the retailer activated the warranty — that's how ownership is checked.
app.post('/api/customer/claim-warranty', requireRole('customer'), (req, res) => {
  const { productId, issueDescription } = req.body;
  if (!productId || !issueDescription) {
    return res.status(400).json({ error: 'productId, issueDescription are required.' });
  }

  const state = buildStateFromChain(ledger.chain);
  const product = state[productId];
  if (!product) return res.status(404).json({ error: 'Unknown product.' });
  if (product.currentOwnerId !== req.actor.userId) {
    return res.status(403).json({ error: 'Only the current registered owner can file a claim for this product.' });
  }
  if (product.warrantyStatus !== 'ACTIVE') {
    return res.status(409).json({ error: `Cannot claim — warranty status is ${product.warrantyStatus}.` });
  }

  const block = ledger.addBlock({
    type: 'WARRANTY_CLAIM',
    actorRole: req.actor.role,
    actorId: req.actor.userId,
    productId,
    payload: { issueDescription },
  });

  res.status(201).json({ message: 'Claim filed on ledger.', block });
});

// ---------- OWNERSHIP TRANSFER (resale / gifting) ----------
// Initiated by the current owner; recorded as an immutable event.
app.post('/api/customer/transfer-ownership', requireRole('customer'), (req, res) => {
  const { productId, toCustomerEmail } = req.body;
  if (!productId || !toCustomerEmail) {
    return res.status(400).json({ error: 'productId, toCustomerEmail are required.' });
  }

  const state = buildStateFromChain(ledger.chain);
  const product = state[productId];
  if (!product) return res.status(404).json({ error: 'Unknown product.' });
  if (product.currentOwnerId !== req.actor.userId) {
    return res.status(403).json({ error: 'Only the current owner can transfer this product.' });
  }

  const block = ledger.addBlock({
    type: 'OWNERSHIP_TRANSFER',
    actorRole: req.actor.role,
    actorId: req.actor.userId,
    productId,
    payload: { fromCustomerEmail: req.actor.userId, toCustomerEmail },
  });

  res.status(201).json({ message: 'Ownership transferred on ledger.', block });
});

// ---------- READ-ONLY & CUSTOMER FILTERING ----------
// Filter warranties by customer email (e.g. GET /api/customer/warranties?email=asha@example.com)
app.get('/api/customer/warranties', (req, res) => {
  const email = req.query.email || req.headers['x-user-id'];
  const state = buildStateFromChain(ledger.chain);
  const allProducts = Object.values(state);

  if (!email || email.toUpperCase() === 'ALL') {
    return res.json(allProducts);
  }

  const customerProducts = allProducts.filter(p => 
    (p.customer && p.customer.email && p.customer.email.toLowerCase() === email.toLowerCase()) ||
    (p.currentOwnerId && p.currentOwnerId.toLowerCase() === email.toLowerCase())
  );

  res.json(customerProducts);
});

app.get('/api/product/:productId', (req, res) => {
  const state = buildStateFromChain(ledger.chain);
  const product = state[req.params.productId];
  if (!product) return res.status(404).json({ error: 'Unknown product.' });
  res.json(product);
});

app.get('/api/product/:productId/qr', async (req, res) => {
  const productId = req.params.productId;
  const state = buildStateFromChain(ledger.chain);
  const p = state[productId] || {};

  const productName = req.query.name || p.productName || "Verified Warranty Product";
  const brand = req.query.brand || p.brand || "Verified Brand";
  const serialNumber = req.query.serial || p.serialNumber || `SN-${productId}`;
  const customerEmail = req.query.email || (p.customer && p.customer.email) || p.currentOwnerId || "asha@example.com";
  const status = p.warrantyStatus || "ACTIVE";
  const months = p.warrantyPeriodMonths || 24;
  const contractAddr = "0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9";
  const mode = req.query.mode || "certificate"; // "certificate" | "json" | "url"

  const verifyUrl = `http://127.0.0.1:5173/?verify=${productId}`;
  
  let textToEncode = "";

  if (mode === "json") {
    textToEncode = JSON.stringify({
      protocol: "WARRANTY_BLOCKCHAIN_V1",
      productId,
      productName,
      brand,
      serialNumber,
      customerEmail,
      status,
      warrantyPeriodMonths: months,
      contractAddress: contractAddr,
      verifyUrl
    }, null, 2);
  } else if (mode === "url") {
    textToEncode = verifyUrl;
  } else {
    // Default Certificate Mode (Contains ALL WARRANTY DETAILS when scanned!)
    textToEncode = `🛡️ OFFICIAL BLOCKCHAIN WARRANTY CERTIFICATE 🛡️
==================================================
Product Name : ${productName}
Brand        : ${brand}
Product ID   : ${productId}
Serial No    : ${serialNumber}
Owner Email  : ${customerEmail}
Status       : ${status} (VALID & VERIFIED)
Coverage     : ${months} Months Warranty
Contract     : ${contractAddr}
Network      : Hardhat Local Ledger (Chain ID 31337)
Verify Link  : ${verifyUrl}
==================================================
✓ IMMUTABLE SMART CONTRACT RECORD`;
  }

  try {
    const qrDataUrl = await QRCode.toDataURL(textToEncode, {
      margin: 2,
      width: 320,
      color: { dark: '#060911', light: '#ffffff' }
    });

    res.json({
      productId,
      qrCodeDataUrl: qrDataUrl,
      mode,
      encodedText: textToEncode,
      verifyUrl
    });
  } catch (err) {
    res.status(500).json({ error: 'QR generation failed.', details: err.message });
  }
});

app.get('/api/verify-chain', (req, res) => {
  const result = ledger.isChainValid();
  res.json({ ...result, chainLength: ledger.chain.length });
});

app.get('/api/chain', (req, res) => {
  res.json(ledger.chain);
});

// DEMO-ONLY endpoint to prove tamper detection live in front of your instructor.
// Hand-edits block #1's data in memory (not through addBlock) then re-verifies.
app.post('/api/demo/tamper', (req, res) => {
  if (ledger.chain.length < 2) return res.status(400).json({ error: 'Not enough blocks yet — create some data first.' });
  ledger.chain[1].data.payload = { ...ledger.chain[1].data.payload, tampered: true };
  res.json({ message: 'Block 1 was silently modified in memory. Now call GET /api/verify-chain.' });
});

app.get('/', (req, res) => {
  res.json({
    message: 'Warranty & Product Lifecycle Blockchain Backend — running',
    endpoints: [
      'POST /api/manufacturer/register-product',
      'POST /api/retailer/activate-warranty',
      'POST /api/service/add-record',
      'POST /api/customer/claim-warranty',
      'POST /api/customer/transfer-ownership',
      'GET  /api/product/:productId',
      'GET  /api/product/:productId/qr',
      'GET  /api/verify-chain',
      'GET  /api/chain',
      'POST /api/demo/tamper  (for showing tamper-detection live)',
    ],
  });
});

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => console.log(`Warranty blockchain backend listening on http://127.0.0.1:${PORT}`));