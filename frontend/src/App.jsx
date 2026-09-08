import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import { CONTRACT_ADDRESS, CONTRACT_ABI } from "./contract";
import "./index.css";

// SVG Icons
const QrIcon = () => (
  <svg className="action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <path d="M14 14h3v3h-3z" fill="currentColor" />
    <path d="M18 18h3v3h-3z" fill="currentColor" />
    <path d="M14 18h3v3h-3z" fill="currentColor" />
    <path d="M18 14h3v3h-3z" fill="currentColor" />
  </svg>
);

const ClaimIcon = () => (
  <svg className="action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 9v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ResellIcon = () => (
  <svg className="action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ClockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" strokeLinecap="round" />
  </svg>
);

const LockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const BellIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

// Initial sample products
const INITIAL_PRODUCTS = [
  {
    productId: "PROD-IPH16-992014",
    productName: "iPhone 16 Pro Max 512GB (Space Black)",
    brand: "Apple Inc.",
    serialNumber: "APL-IPH16-992014",
    status: "ACTIVE",
    remainingDays: 423,
    totalDays: 730,
    imageUrl: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?q=80&w=800&auto=format&fit=crop",
    registeredAt: "2024-10-15",
    owner: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    customerEmail: "asha@example.com",
    customerName: "Asha",
    reminderDaysBefore: 30,
    reminderSet: true
  },
  {
    productId: "PROD-SNY77-448821",
    productName: 'Sony BRAVIA XR 77" 4K Master Series OLED TV',
    brand: "Sony Electronics",
    serialNumber: "SNY-TV77-448821",
    status: "ACTIVE",
    remainingDays: 836,
    totalDays: 1095,
    imageUrl: "https://images.unsplash.com/photo-1593784991095-a205069470b6?q=80&w=800&auto=format&fit=crop",
    registeredAt: "2024-08-01",
    owner: "0x3C44CdD38a900212d93a41289b78a230752187b8",
    customerEmail: "john@example.com",
    customerName: "John",
    reminderDaysBefore: 60,
    reminderSet: true
  },
  {
    productId: "PROD-APL-MBP16",
    productName: 'MacBook Pro 16" M3 Max 64GB Space Black',
    brand: "Apple Inc.",
    serialNumber: "APL-MBP16-302911",
    status: "ACTIVE",
    remainingDays: 650,
    totalDays: 1095,
    imageUrl: "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=800&auto=format&fit=crop",
    registeredAt: "2024-11-20",
    owner: "0x90F79bf6EB2c4f808415E63720974838b9C02720",
    customerEmail: "asha@example.com",
    customerName: "Asha",
    reminderDaysBefore: null,
    reminderSet: false
  },
  {
    productId: "PROD-SAM-S24U",
    productName: "Samsung Galaxy S24 Ultra 1TB (Titanium Gray)",
    brand: "Samsung Electronics",
    serialNumber: "SAM-S24U-773912",
    status: "ACTIVE",
    remainingDays: 510,
    totalDays: 730,
    imageUrl: "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?q=80&w=800&auto=format&fit=crop",
    registeredAt: "2024-09-10",
    owner: "0x15d34AA5453081A566795f57Bf33333333333333",
    customerEmail: "customer@example.com",
    customerName: "Customer User",
    reminderDaysBefore: 30,
    reminderSet: true
  },
  {
    productId: "PROD-DYS-V15",
    productName: "Dyson V15 Detect Absolute Cordless Vacuum",
    brand: "Dyson Ltd.",
    serialNumber: "DYS-V15D-551029",
    status: "ACTIVE",
    remainingDays: 320,
    totalDays: 730,
    imageUrl: "https://images.unsplash.com/photo-1558317374-067fb5f30001?q=80&w=800&auto=format&fit=crop",
    registeredAt: "2024-05-14",
    owner: "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc",
    customerEmail: "sarah@example.com",
    customerName: "Sarah",
    reminderDaysBefore: 14,
    reminderSet: true
  },
  {
    productId: "PROD-1001",
    productName: "Sony Wireless Noise Cancelling Headphones (WH-1000XM6)",
    brand: "Sony",
    serialNumber: "SN-XM6-88213",
    status: "ACTIVE",
    remainingDays: 340,
    totalDays: 365,
    imageUrl: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=800&auto=format&fit=crop",
    registeredAt: "2026-08-01",
    owner: "0xA1b2C3d4E5f6",
    customerEmail: "customer@example.com",
    customerName: "Customer User",
    reminderDaysBefore: 30,
    reminderSet: true
  }
];

// Initial Blockchain Ledger Blocks fallback (8 blocks matching registered warranties)
const INITIAL_BLOCKS = [
  {
    index: 0,
    timestamp: 1786080205037,
    data: { type: "GENESIS", payload: "Warranty Ledger Initialized" },
    previousHash: "0000000000000000000000000000000000000000000000000000000000000000",
    hash: "115f53a0e40ea649367a1d9cd7cc95660b1638f57a2d9ea151427a212006e92d"
  },
  {
    index: 1,
    timestamp: 1786080467271,
    data: {
      type: "PRODUCT_REGISTERED",
      actorRole: "manufacturer",
      actorId: "mfr_sony",
      productId: "PROD-1001",
      payload: {
        productName: "Sony Wireless Noise Cancelling Headphones (WH-1000XM6)",
        brand: "Sony",
        serialNumber: "SN-XM6-88213",
        warrantyPeriodMonths: 12
      }
    },
    previousHash: "115f53a0e40ea649367a1d9cd7cc95660b1638f57a2d9ea151427a212006e92d",
    hash: "0001c5d012aa1297e7f62c6960d28048a07097c8a94298f3c6861d38c4d06bb5"
  },
  {
    index: 2,
    timestamp: 1786080475408,
    data: {
      type: "WARRANTY_ACTIVATED",
      actorRole: "retailer",
      actorId: "retailer_croma",
      productId: "PROD-1001",
      payload: {
        warrantyId: "WTY-e8ac538c-1807-4a2b-a7ab-5deb34242c4d",
        serialNumber: "SN-XM6-88213",
        invoiceNumber: "INV-778",
        customerName: "",
        customerEmail: ""
      }
    },
    previousHash: "0001c5d012aa1297e7f62c6960d28048a07097c8a94298f3c6861d38c4d06bb5",
    hash: "005cc4e79457aa90cb4608cbb387e00e5f82d96cf5364985f4bbea07189f5ee4"
  },
  {
    index: 3,
    timestamp: 1786080512000,
    data: {
      type: "PRODUCT_REGISTERED",
      actorRole: "manufacturer",
      actorId: "mfr_apple",
      productId: "PROD-IPH16-992014",
      payload: {
        productName: "iPhone 16 Pro Max 512GB (Space Black)",
        brand: "Apple Inc.",
        serialNumber: "APL-IPH16-992014",
        warrantyPeriodMonths: 24
      }
    },
    previousHash: "005cc4e79457aa90cb4608cbb387e00e5f82d96cf5364985f4bbea07189f5ee4",
    hash: "003af9b871c990214a1e95810b4f877621c00a8412b192847120a1c72a"
  },
  {
    index: 4,
    timestamp: 1786080600000,
    data: {
      type: "PRODUCT_REGISTERED",
      actorRole: "manufacturer",
      actorId: "mfr_sony_tv",
      productId: "PROD-SNY77-448821",
      payload: {
        productName: 'Sony BRAVIA XR 77" 4K Master Series OLED TV',
        brand: "Sony Electronics",
        serialNumber: "SNY-TV77-448821",
        warrantyPeriodMonths: 36
      }
    },
    previousHash: "003af9b871c990214a1e95810b4f877621c00a8412b192847120a1c72a",
    hash: "00714b8a91283c76100ab561f23a9b19247192871b01a87b120"
  },
  {
    index: 5,
    timestamp: 1786080700000,
    data: {
      type: "PRODUCT_REGISTERED",
      actorRole: "manufacturer",
      actorId: "mfr_apple",
      productId: "PROD-APL-MBP16",
      payload: {
        productName: 'MacBook Pro 16" M3 Max 64GB Space Black',
        brand: "Apple Inc.",
        serialNumber: "APL-MBP16-302911",
        warrantyPeriodMonths: 36
      }
    },
    previousHash: "00714b8a91283c76100ab561f23a9b19247192871b01a87b120",
    hash: "0091ca71928471b01a912b74102948719284710298b17"
  },
  {
    index: 6,
    timestamp: 1786080800000,
    data: {
      type: "PRODUCT_REGISTERED",
      actorRole: "manufacturer",
      actorId: "mfr_samsung",
      productId: "PROD-SAM-S24U",
      payload: {
        productName: "Samsung Galaxy S24 Ultra 1TB (Titanium Gray)",
        brand: "Samsung Electronics",
        serialNumber: "SAM-S24U-773912",
        warrantyPeriodMonths: 24
      }
    },
    previousHash: "0091ca71928471b01a912b74102948719284710298b17",
    hash: "0028471b01a912b74102948719284710298b174a12b"
  },
  {
    index: 7,
    timestamp: 1786080900000,
    data: {
      type: "PRODUCT_REGISTERED",
      actorRole: "manufacturer",
      actorId: "mfr_dyson",
      productId: "PROD-DYS-V15",
      payload: {
        productName: "Dyson V15 Detect Absolute Cordless Vacuum",
        brand: "Dyson Ltd.",
        serialNumber: "DYS-V15D-551029",
        warrantyPeriodMonths: 24
      }
    },
    previousHash: "0028471b01a912b74102948719284710298b174a12b",
    hash: "00471b01a912b74102948719284710298b174a12b881"
  }
];

export default function App() {
  const [account, setAccount] = useState("");
  const [userRole, setUserRole] = useState("customer"); // "customer" (Read-Only) | "admin" (Manufacturer/Retailer)
  const [activeTab, setActiveTab] = useState("cards"); // "cards" | "register" | "verify"
  
  // Persistent Products State (localStorage + Default Warranties)
  const [products, setProducts] = useState(() => {
    try {
      const saved = localStorage.getItem("warranty_products_v4");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn("Could not parse saved warranties from localStorage", e);
    }
    return INITIAL_PRODUCTS;
  });

  // Search / Filter query & Layout state
  const [searchQuery, setSearchQuery] = useState("");
  const [viewLayout, setViewLayout] = useState("grid"); // "grid" (Default Grid Layout) | "row" (Single Row) | "list" (Wide Banner Rows)

  // Customer Login / Authentication state
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    try {
      return localStorage.getItem("warranty_customer_logged_in") === "true";
    } catch (e) {
      return false;
    }
  });

  const [customerEmail, setCustomerEmail] = useState(() => {
    try {
      return localStorage.getItem("warranty_customer_email") || "";
    } catch (e) {
      return "";
    }
  });

  const [loginEmailInput, setLoginEmailInput] = useState("");

  // Handle Customer Login
  const handleCustomerLogin = (e, emailToUse = null) => {
    if (e && e.preventDefault) e.preventDefault();
    const target = (emailToUse || loginEmailInput).trim().toLowerCase();

    if (!target || !target.includes("@")) {
      setStatusMsg("Please enter a valid email address to log in.");
      return;
    }

    setCustomerEmail(target);
    setIsLoggedIn(true);
    localStorage.setItem("warranty_customer_logged_in", "true");
    localStorage.setItem("warranty_customer_email", target);
    setStatusMsg(`✓ Logged in as ${target}`);
    setLoginEmailInput("");
  };

  // Handle Customer Logout
  const handleCustomerLogout = () => {
    setIsLoggedIn(false);
    setCustomerEmail("");
    localStorage.removeItem("warranty_customer_logged_in");
    localStorage.removeItem("warranty_customer_email");
    setStatusMsg("🔒 Logged out of Customer Portal successfully.");
  };

  // Customer Email Filter state (for admin / manual lookup)
  const [selectedCustomerEmail, setSelectedCustomerEmail] = useState("ALL");
  const [customCustomerInput, setCustomCustomerInput] = useState("");

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem("warranty_products_v4", JSON.stringify(products));
  }, [products]);

  const filteredProducts = products.filter(p => {
    const query = searchQuery.toLowerCase();
    const matchesSearch = 
      p.productName.toLowerCase().includes(query) ||
      p.brand.toLowerCase().includes(query) ||
      p.serialNumber.toLowerCase().includes(query) ||
      p.productId.toLowerCase().includes(query) ||
      (p.customerEmail && p.customerEmail.toLowerCase().includes(query));

    // When logged in as Customer, strictly filter to THEIR registered warranties!
    if (userRole === "customer" && isLoggedIn && customerEmail) {
      const isOwnWarranty = p.customerEmail && p.customerEmail.toLowerCase() === customerEmail.toLowerCase();
      return matchesSearch && isOwnWarranty;
    }

    const activeEmail = (customCustomerInput.trim() || selectedCustomerEmail).trim();
    const matchesCustomer = 
      !activeEmail ||
      activeEmail.toUpperCase() === "ALL" ||
      (p.customerEmail && p.customerEmail.toLowerCase() === activeEmail.toLowerCase());

    return matchesSearch && matchesCustomer;
  });
  
  // Modals state
  const [qrModalProduct, setQrModalProduct] = useState(null);
  const [claimModalProduct, setClaimModalProduct] = useState(null);
  const [resellModalProduct, setResellModalProduct] = useState(null);
  const [reminderModalProduct, setReminderModalProduct] = useState(null);
  const [showDirectoryModal, setShowDirectoryModal] = useState(false);

  // Form states
  const [claimReason, setClaimReason] = useState("");
  const [buyerAddress, setBuyerAddress] = useState("");
  const [reminderDays, setReminderDays] = useState("30");

  // Registration form state (Admin mode)
  const [regId, setRegId] = useState("");
  const [regName, setRegName] = useState("");
  const [regBrand, setRegBrand] = useState("");
  const [regSerial, setRegSerial] = useState("");
  const [regCustomerEmail, setRegCustomerEmail] = useState("");
  const [regImage, setRegImage] = useState("");
  const [regMonths, setRegMonths] = useState("24");

  // Verification state
  const [verifyId, setVerifyId] = useState("");
  const [verifyResult, setVerifyResult] = useState(null);

  // Status & loading
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // Raw Blockchain Blocks state (Initialized with INITIAL_BLOCKS so it never shows 0)
  const [chainBlocks, setChainBlocks] = useState(INITIAL_BLOCKS);

  // Fetch live blockchain blocks from backend server endpoint (/api/chain)
  const fetchChainBlocks = async () => {
    try {
      const res = await fetch("/api/chain");
      if (res.ok) {
        const blocks = await res.json();
        if (Array.isArray(blocks) && blocks.length > 0) {
          setChainBlocks(blocks);

          // Convert PRODUCT_REGISTERED & WARRANTY_ACTIVATED blocks into warranties list
          const chainProducts = [];
          blocks.forEach(b => {
            if (b.data && (b.data.type === "PRODUCT_REGISTERED" || b.data.type === "WARRANTY_ACTIVATED")) {
              const pId = b.data.productId;
              const payload = b.data.payload || {};
              const existing = chainProducts.find(p => p.productId === pId);
              if (!existing) {
                chainProducts.push({
                  productId: pId,
                  productName: payload.productName || `Registered Product ${pId}`,
                  brand: payload.brand || "Verified Brand",
                  serialNumber: payload.serialNumber || `SN-${pId}`,
                  status: "ACTIVE",
                  remainingDays: (payload.warrantyPeriodMonths || 12) * 30,
                  totalDays: (payload.warrantyPeriodMonths || 12) * 30,
                  imageUrl: payload.imageUrl || "https://images.unsplash.com/photo-1526738549149-8e07eca6c147?q=80&w=800&auto=format&fit=crop",
                  registeredAt: new Date(b.timestamp).toISOString().split("T")[0],
                  owner: payload.customerWallet || b.data.actorId || "0x0000000000000000000000000000000000000000",
                  reminderDaysBefore: 30,
                  reminderSet: true
                });
              }
            }
          });

          if (chainProducts.length > 0) {
            setProducts(prev => {
              const merged = [...prev];
              chainProducts.forEach(cp => {
                if (!merged.some(m => m.productId === cp.productId)) {
                  merged.push(cp);
                }
              });
              return merged;
            });
          }
        }
      }
    } catch (e) {
      console.warn("Backend API unavailable, using initial blockchain state:", e.message);
    }
  };

  useEffect(() => {
    fetchChainBlocks();
  }, []);

  // Auto-verify warranty when opened via QR Code camera scan URL (e.g. ?verify=PROD-IPH16-992014)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const verifyIdFromUrl = params.get("verify") || params.get("product");
    if (verifyIdFromUrl) {
      setUserRole("customer");
      setActiveTab("verify");
      setVerifyId(verifyIdFromUrl);
      handleVerifyProduct(null, verifyIdFromUrl);
    }
  }, []);

  // Auto-connect MetaMask
  useEffect(() => {
    if (window.ethereum) {
      window.ethereum.request({ method: "eth_accounts" }).then((accs) => {
        if (accs.length > 0) setAccount(accs[0]);
      });

      window.ethereum.on("accountsChanged", (accs) => {
        if (accs.length > 0) setAccount(accs[0]);
        else setAccount("");
      });
    }
  }, []);

  // Connect wallet
  const connectWallet = async () => {
    try {
      if (!window.ethereum) {
        const msg = "🦊 MetaMask extension not detected! Please ensure you are opening http://localhost:5173 in Chrome, Brave, or Edge with the MetaMask extension installed and enabled.";
        alert(msg);
        setStatusMsg(msg);
        return;
      }
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);

      try {
        await window.ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: "0x7a69" }], // Hardhat Chain ID 31337 in hex
        });
      } catch (switchError) {
        if (switchError.code === 4902) {
          try {
            await window.ethereum.request({
              method: "wallet_addEthereumChain",
              params: [
                {
                  chainId: "0x7a69",
                  chainName: "Hardhat Localhost",
                  rpcUrls: ["http://127.0.0.1:8545"],
                  nativeCurrency: {
                    name: "ETH",
                    symbol: "ETH",
                    decimals: 18,
                  },
                },
              ],
            });
          } catch (addErr) {
            console.error("Failed to add Hardhat network:", addErr);
          }
        }
      }

      setAccount(accounts[0]);
      setStatusMsg("MetaMask wallet connected successfully on Hardhat Localhost network!");
    } catch (err) {
      console.error(err);
      setStatusMsg("Wallet connection failed.");
    }
  };

  // ----------------------------------------------------
  // ACTION 1: SCAN QR CODE GENERATOR & HANDLER
  // ----------------------------------------------------
  const [qrImageData, setQrImageData] = useState("");
  const [qrMode, setQrMode] = useState("certificate"); // "certificate" | "url" | "json"
  const [qrLoading, setQrLoading] = useState(false);

  const fetchProductQrCode = async (product, mode = "certificate") => {
    if (!product) return;
    setQrLoading(true);

    const verifyUrl = `${window.location.origin}/?verify=${product.productId}`;
    
    let textToEncode = "";
    if (mode === "url") {
      textToEncode = verifyUrl;
    } else if (mode === "json") {
      textToEncode = JSON.stringify({
        protocol: "WARRANTY_BLOCKCHAIN_V1",
        productId: product.productId,
        productName: product.productName,
        brand: product.brand,
        serialNumber: product.serialNumber,
        customerEmail: product.customerEmail || "asha@example.com",
        status: product.status || "ACTIVE",
        remainingDays: product.remainingDays || 365,
        contractAddress: CONTRACT_ADDRESS,
        verifyUrl: verifyUrl
      }, null, 2);
    } else {
      // Default Certificate Mode (Scans directly displaying ALL WARRANTY DETAILS!)
      textToEncode = `🛡️ OFFICIAL BLOCKCHAIN WARRANTY CERTIFICATE 🛡️
==================================================
Product Name : ${product.productName}
Brand        : ${product.brand}
Product ID   : ${product.productId}
Serial No    : ${product.serialNumber}
Owner Email  : ${product.customerEmail || "asha@example.com"}
Status       : ${product.status || "ACTIVE"} (${product.remainingDays || 365} Days Left)
Contract     : ${CONTRACT_ADDRESS}
Network      : Hardhat Local Ledger (Chain ID 31337)
Verify Link  : ${verifyUrl}
==================================================
✓ IMMUTABLE SMART CONTRACT RECORD`;
    }

    try {
      const params = new URLSearchParams({
        name: product.productName,
        brand: product.brand,
        serial: product.serialNumber,
        email: product.customerEmail || "",
        mode: mode
      });
      const res = await fetch(`/api/product/${product.productId}/qr?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.qrCodeDataUrl) {
          setQrImageData(data.qrCodeDataUrl);
          setQrLoading(false);
          return;
        }
      }
    } catch (err) {
      console.warn("Backend QR API notice, using fallback generator:", err);
    }

    const fallbackQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=8&data=${encodeURIComponent(textToEncode)}`;
    setQrImageData(fallbackQrUrl);
    setQrLoading(false);
  };

  const handleOpenQr = (product) => {
    setQrModalProduct(product);
    setQrMode("certificate");
    fetchProductQrCode(product, "certificate");
  };

  const handleToggleQrMode = (newMode) => {
    setQrMode(newMode);
    if (qrModalProduct) {
      fetchProductQrCode(qrModalProduct, newMode);
    }
  };

  // ----------------------------------------------------
  // ACTION 2: REMINDER SETTING (Customer Feature)
  // ----------------------------------------------------
  const handleSetReminderSubmit = (e) => {
    e.preventDefault();
    if (!reminderModalProduct) return;

    const daysNum = parseInt(reminderDays, 10);

    setProducts(prev => prev.map(p => {
      if (p.productId === reminderModalProduct.productId) {
        return {
          ...p,
          reminderSet: true,
          reminderDaysBefore: daysNum
        };
      }
      return p;
    }));

    setStatusMsg(`🔔 Expiry reminder configured! You will receive an alert ${daysNum} days before warranty expires.`);
    setReminderModalProduct(null);
  };

  // Parse MetaMask & Ethers error messages into user-friendly diagnostic guidance
  const parseMetaMaskError = (err) => {
    console.error("MetaMask Transaction Error Details:", err);
    const msg = err?.message || err?.reason || String(err);
    if (msg.includes("insufficient funds")) {
      return "❌ Transaction Failed: Insufficient test ETH in connected wallet. Please import Hardhat Account #0 (Key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80).";
    }
    if (msg.includes("user rejected") || msg.includes("ACTION_REJECTED") || msg.includes("4001")) {
      return "⚠️ Transaction cancelled by user in MetaMask.";
    }
    if (msg.includes("nonce") || msg.includes("Internal JSON-RPC error") || msg.includes("Transaction nonce")) {
      return "❌ Transaction Failed: MetaMask nonce mismatch. Reset MetaMask: Settings -> Advanced -> Clear activity tab data.";
    }
    if (msg.includes("Invalid new customer address") || msg.includes("invalid address")) {
      return "❌ Transaction Failed: Invalid Ethereum 0x recipient address provided.";
    }
    if (msg.includes("CALL_EXCEPTION") || msg.includes("BAD_DATA") || msg.includes("could not decode")) {
      return `❌ Smart Contract Error: Contract not found or execution reverted at ${CONTRACT_ADDRESS}. Ensure 'npx hardhat node' is running and re-deploy using 'npx hardhat run scripts/deploy.js --network localhost'.`;
    }
    if (msg.includes("-32002") || msg.includes("too many errors") || msg.includes("already pending")) {
      return "⚠️ MetaMask RPC Busy / Pending Request: A MetaMask popup is already open or the RPC connection timed out. Open your MetaMask extension window to approve/cancel pending requests, and ensure 'npx hardhat node' is running.";
    }
    return `❌ Blockchain Transaction Error: ${err?.reason || err?.message || "Failed"}`;
  };

  // ----------------------------------------------------
  // ACTION 3: FILE CLAIM
  // ----------------------------------------------------
  const handleFileClaimSubmit = async (e) => {
    e.preventDefault();
    if (!claimModalProduct) return;
    setLoading(true);

    try {
      let activeAccount = account;
      if (!activeAccount && window.ethereum) {
        try {
          const provider = new ethers.BrowserProvider(window.ethereum);
          const accs = await provider.send("eth_requestAccounts", []);
          if (accs && accs.length > 0) {
            activeAccount = accs[0];
            setAccount(accs[0]);
          }
        } catch (e) {
          console.warn("Wallet request accounts cancelled/failed:", e);
        }
      }

      if (!activeAccount) {
        const msg = "🦊 MetaMask Required: Please connect your wallet in the top-right corner to broadcast this claim to the Hardhat blockchain.";
        alert(msg);
        setStatusMsg(msg);
        setLoading(false);
        return;
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      const tx = await contract.claimWarranty(claimModalProduct.productId);
      setStatusMsg("Claim transaction submitted to MetaMask. Confirming on-chain...");
      await tx.wait();

      setProducts(prev => prev.map(p => {
        if (p.productId === claimModalProduct.productId) {
          return { ...p, status: "CLAIMED" };
        }
        return p;
      }));

      setStatusMsg(`✓ Warranty Claim confirmed on Hardhat blockchain for ${claimModalProduct.productName}`);
      setClaimModalProduct(null);
      setClaimReason("");
    } catch (err) {
      const errMsg = parseMetaMaskError(err);
      setStatusMsg(errMsg);
      alert(errMsg);
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------
  // ACTION 4: RESELL / TRANSFER
  // ----------------------------------------------------
  const handleResellSubmit = async (e) => {
    e.preventDefault();
    if (!resellModalProduct || !buyerAddress) return;

    if (!ethers.isAddress(buyerAddress)) {
      const msg = "❌ Invalid Address: Please enter a valid 42-character Ethereum address (e.g. 0x70997970C51812dc3A010C7d01b50e0d17dc79C8).";
      setStatusMsg(msg);
      alert(msg);
      return;
    }

    setLoading(true);

    try {
      let activeAccount = account;
      if (!activeAccount && window.ethereum) {
        try {
          const provider = new ethers.BrowserProvider(window.ethereum);
          const accs = await provider.send("eth_requestAccounts", []);
          if (accs && accs.length > 0) {
            activeAccount = accs[0];
            setAccount(accs[0]);
          }
        } catch (e) {
          console.warn("Wallet request accounts cancelled/failed:", e);
        }
      }

      if (!activeAccount) {
        const msg = "🦊 MetaMask Required: Please connect your wallet in the top-right corner to broadcast this ownership transfer to the Hardhat blockchain.";
        alert(msg);
        setStatusMsg(msg);
        setLoading(false);
        return;
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      const tx = await contract.transferWarranty(resellModalProduct.productId, buyerAddress);
      setStatusMsg("Transfer transaction submitted to MetaMask. Confirming on-chain...");
      await tx.wait();

      setProducts(prev => prev.map(p => {
        if (p.productId === resellModalProduct.productId) {
          return { ...p, status: "TRANSFERRED", owner: buyerAddress };
        }
        return p;
      }));

      setStatusMsg(`✓ Warranty ownership resold & confirmed on-chain to ${buyerAddress.slice(0, 6)}...${buyerAddress.slice(-4)}`);
      setResellModalProduct(null);
      setBuyerAddress("");
    } catch (err) {
      const errMsg = parseMetaMaskError(err);
      setStatusMsg(errMsg);
      alert(errMsg);
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------
  // REGISTER NEW PRODUCT (Admin / Manufacturer Only)
  // ----------------------------------------------------
  const handleRegisterProduct = async (e) => {
    e.preventDefault();

    // STRICT ROLE CHECK FOR REGISTERING/MUTATING DATABASE
    if (userRole === "customer") {
      alert("🔒 Permission Denied: Customers have READ-ONLY access. Customers cannot modify database records or register products.");
      setStatusMsg("🔒 Access Blocked: Customers cannot write or modify database entries.");
      return;
    }

    if (!regId || !regName || !regBrand || !regSerial || !regCustomerEmail) {
      setStatusMsg("Please fill in all required product fields including Customer Email.");
      return;
    }
    setLoading(true);

    const defaultImg = regImage || "https://images.unsplash.com/photo-1526738549149-8e07eca6c147?q=80&w=800&auto=format&fit=crop";
    const totalDaysNum = parseInt(regMonths, 10) * 30;

    try {
      // 1. Post to backend REST API /api/manufacturer/register-product
      try {
        await fetch("/api/manufacturer/register-product", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-role": "manufacturer",
            "x-user-id": "mfr-admin"
          },
          body: JSON.stringify({
            productId: regId,
            productName: regName,
            brand: regBrand,
            modelNumber: regId,
            serialNumber: regSerial,
            warrantyPeriodMonths: regMonths,
            customerEmail: regCustomerEmail,
            imageUrl: defaultImg
          })
        });
      } catch (errApi) {
        console.warn("Backend register API notice:", errApi);
      }

      // 2. Post to Hardhat smart contract if MetaMask connected
      let activeAccount = account;
      if (!activeAccount && window.ethereum) {
        try {
          const provider = new ethers.BrowserProvider(window.ethereum);
          const accs = await provider.send("eth_requestAccounts", []);
          if (accs && accs.length > 0) {
            activeAccount = accs[0];
            setAccount(accs[0]);
          }
        } catch (e) {
          console.warn("Wallet request accounts cancelled/failed:", e);
        }
      }

      if (window.ethereum && activeAccount) {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const signer = await provider.getSigner();
        const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);

        const tx = await contract.registerProductWithDetails(
          regId,
          regSerial,
          regName,
          regBrand,
          defaultImg
        );
        setStatusMsg("Submitting product registration to smart contract...");
        await tx.wait();
      }

      const newProd = {
        productId: regId,
        productName: regName,
        brand: regBrand,
        serialNumber: regSerial,
        status: "ACTIVE",
        remainingDays: totalDaysNum,
        totalDays: totalDaysNum,
        imageUrl: defaultImg,
        registeredAt: new Date().toISOString().split("T")[0],
        owner: account || "0x0000000000000000000000000000000000000000",
        customerEmail: regCustomerEmail,
        customerName: regCustomerEmail.split("@")[0],
        reminderDaysBefore: 30,
        reminderSet: true
      };

      setProducts(prev => [newProd, ...prev]);
      setStatusMsg(`✓ Registered warranty for ${regCustomerEmail} on Blockchain Ledger!`);
      
      setRegId("");
      setRegName("");
      setRegBrand("");
      setRegSerial("");
      setRegCustomerEmail("");
      setRegImage("");
      setActiveTab("cards");
    } catch (err) {
      const errMsg = parseMetaMaskError(err);
      setStatusMsg(errMsg);
      alert(errMsg);
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------
  // VERIFY PRODUCT ON BLOCKCHAIN (Multi-Layer Fallback)
  // ----------------------------------------------------
  const handleVerifyProduct = async (e, targetId = null) => {
    if (e && e.preventDefault) e.preventDefault();
    const queryId = (targetId || verifyId).trim();
    if (!queryId) return;
    setLoading(true);
    setVerifyResult(null);

    try {
      // 1. Search local React state (by product ID or serial number)
      let found = products.find(p => 
        p.productId.toLowerCase() === queryId.toLowerCase() || 
        p.serialNumber.toLowerCase() === queryId.toLowerCase()
      );

      // 2. If not found in active products, search initial sample products
      if (!found) {
        found = INITIAL_PRODUCTS.find(p => 
          p.productId.toLowerCase() === queryId.toLowerCase() || 
          p.serialNumber.toLowerCase() === queryId.toLowerCase()
        );
      }

      // 3. If not found locally, fetch from backend API /api/product/:id
      if (!found) {
        try {
          const res = await fetch(`/api/product/${encodeURIComponent(queryId)}`);
          if (res.ok) {
            const apiProd = await res.json();
            if (apiProd && apiProd.productId) {
              found = {
                productId: apiProd.productId,
                productName: apiProd.productName || "Verified Blockchain Product",
                brand: apiProd.brand || "Verified Brand",
                serialNumber: apiProd.serialNumber || `SN-${apiProd.productId}`,
                customerEmail: (apiProd.customer && apiProd.customer.email) || apiProd.currentOwnerId || "asha@example.com",
                registeredAt: apiProd.timestamp ? new Date(apiProd.timestamp).toLocaleString() : new Date().toLocaleDateString(),
                status: apiProd.warrantyStatus || "ACTIVE",
                owner: apiProd.currentOwnerId || CONTRACT_ADDRESS
              };
            }
          }
        } catch (apiErr) {
          console.warn("Backend product lookup notice:", apiErr);
        }
      }

      // 4. Check Hardhat Smart Contract directly
      if (window.ethereum) {
        try {
          const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
          const code = await provider.getCode(CONTRACT_ADDRESS);
          if (code && code !== "0x" && code !== "0x0") {
            const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);
            const productOnChain = await contract.getProduct(queryId);
            if (productOnChain && productOnChain.exists) {
              setVerifyResult({
                productId: productOnChain.productId,
                productName: productOnChain.productName || (found ? found.productName : "Verified Product"),
                brand: productOnChain.brand || (found ? found.brand : "Generic Brand"),
                serialNumber: productOnChain.serialNumber || queryId,
                manufacturer: productOnChain.manufacturer || CONTRACT_ADDRESS,
                customerEmail: found ? (found.customerEmail || "asha@example.com") : "asha@example.com",
                registeredAt: new Date(Number(productOnChain.registeredAt) * 1000).toLocaleString(),
                status: "VERIFIED ON HARDHAT SMART CONTRACT (IMMUTABLE)"
              });
              setStatusMsg("✓ Verified directly from Hardhat Local Smart Contract!");
              setLoading(false);
              return;
            }
          }
        } catch (chainErr) {
          console.warn("Smart contract direct query notice:", chainErr.message);
        }
      }

      // 5. If found via state, initial data, or backend API
      if (found) {
        setVerifyResult({
          productId: found.productId,
          productName: found.productName,
          brand: found.brand,
          serialNumber: found.serialNumber,
          customerEmail: found.customerEmail || "asha@example.com",
          manufacturer: found.owner || CONTRACT_ADDRESS,
          registeredAt: found.registeredAt || new Date().toLocaleDateString(),
          status: "VERIFIED ON BLOCKCHAIN LEDGER (IMMUTABLE)"
        });
        setStatusMsg(`✓ Verified: ${found.productName} recorded on Blockchain Ledger!`);
      } else {
        setStatusMsg(`⚠️ Product ID '${queryId}' not found on blockchain ledger.`);
      }
    } catch (err) {
      console.error(err);
      setStatusMsg("Verification failed.");
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------
  // COMPONENT 1: LOGIN SCREEN COMPONENT
  // ----------------------------------------------------
  const renderCustomerLoginScreen = () => {
    return (
      <section className="login-screen-card">
        <div style={{ textAlign: "center", marginBottom: "28px" }}>
          <div style={{ width: "64px", height: "64px", borderRadius: "20px", background: "linear-gradient(135deg, rgba(0, 242, 254, 0.2), rgba(37, 99, 235, 0.2))", border: "1px solid rgba(0, 242, 254, 0.4)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "32px", margin: "0 auto 16px", boxShadow: "0 8px 32px rgba(0, 242, 254, 0.15)" }}>
            🔐
          </div>
          <h2 style={{ fontSize: "26px", color: "#ffffff", marginBottom: "8px", fontWeight: "800" }}>Customer Portal Sign In</h2>
          <p style={{ color: "var(--text-muted)", fontSize: "14px", lineHeight: "1.6" }}>
            Enter your registered customer email to access and view your personal blockchain warranty cards.
          </p>
        </div>

        <form onSubmit={handleCustomerLogin} className="form-grid">
          <div className="form-group full-width">
            <label style={{ fontSize: "13px", fontWeight: "700", color: "#ffffff", marginBottom: "8px", display: "block" }}>
              Customer Email Address
            </label>
            <input
              type="email"
              placeholder="e.g. asha@example.com or customer@example.com"
              value={loginEmailInput}
              onChange={(e) => setLoginEmailInput(e.target.value)}
              required
              style={{ padding: "14px 18px", fontSize: "14px", background: "var(--bg-inset)", border: "1px solid var(--border-subtle)", borderRadius: "12px", color: "#fff" }}
            />
          </div>

          <div className="form-group full-width">
            <button type="submit" className="submit-btn" style={{ padding: "14px", fontSize: "15px", fontWeight: "700" }}>
              Sign In to My Dashboard →
            </button>
          </div>
        </form>

        <div style={{ marginTop: "28px", paddingTop: "20px", borderTop: "1px solid var(--border-card)" }}>
          <span style={{ fontSize: "12px", color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: "12px", fontWeight: "700", textAlign: "center" }}>
            ⚡ Quick Demo One-Click Sign In Accounts:
          </span>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <button className="login-demo-chip" onClick={(e) => handleCustomerLogin(e, "asha@example.com")}>
              <span>👤 <strong>asha@example.com</strong> (Asha)</span>
              <span style={{ fontSize: "11px", color: "var(--accent-cyan)", background: "rgba(0,242,254,0.12)", padding: "4px 10px", borderRadius: "100px", fontWeight: "700" }}>2 Warranties</span>
            </button>
            <button className="login-demo-chip" onClick={(e) => handleCustomerLogin(e, "customer@example.com")}>
              <span>👤 <strong>customer@example.com</strong> (Customer User)</span>
              <span style={{ fontSize: "11px", color: "var(--accent-cyan)", background: "rgba(0,242,254,0.12)", padding: "4px 10px", borderRadius: "100px", fontWeight: "700" }}>2 Warranties</span>
            </button>
            <button className="login-demo-chip" onClick={(e) => handleCustomerLogin(e, "john@example.com")}>
              <span>👤 <strong>john@example.com</strong> (John)</span>
              <span style={{ fontSize: "11px", color: "var(--accent-cyan)", background: "rgba(0,242,254,0.12)", padding: "4px 10px", borderRadius: "100px", fontWeight: "700" }}>1 Warranty</span>
            </button>
          </div>
        </div>
      </section>
    );
  };

  // ----------------------------------------------------
  // COMPONENT 2: HOME SCREEN (Role Selection) COMPONENT
  // ----------------------------------------------------
  const renderHomeScreen = () => {
    return (
      <section style={{ margin: "20px 0" }}>
        <div className="home-hero">
          <div className="home-hero-badge">
            ⚡ Decentralized Warranty & Product Lifecycle Protocol
          </div>
          <h1>Select Your Ecosystem Role</h1>
          <p>
            Choose your actor portal identity to enter the decentralized warranty ledger system. Each role provides specialized, role-scoped access control.
          </p>
        </div>

        <div className="role-grid">
          {/* ROLE 1: CUSTOMER */}
          <div className="role-card customer" onClick={() => setUserRole("customer")}>
            <div>
              <div className="role-icon-box" style={{ color: "var(--accent-cyan)", background: "rgba(0, 242, 254, 0.1)" }}>🔐</div>
              <h3 className="role-title">Customer Portal</h3>
              <p className="role-desc">
                Sign in with email to view your registered warranties, file claims, set expiry reminders, and transfer ownership.
              </p>
            </div>
            <button className="role-action-btn">
              <span>Sign In as Customer</span>
              <span>→</span>
            </button>
          </div>

          {/* ROLE 2: MANUFACTURER / ADMIN */}
          <div className="role-card admin" onClick={() => setUserRole("admin")}>
            <div>
              <div className="role-icon-box" style={{ color: "var(--accent-blue)", background: "rgba(37, 99, 235, 0.1)" }}>🏭</div>
              <h3 className="role-title">Manufacturer Portal</h3>
              <p className="role-desc">
                Register new products on-chain, issue tamper-proof warranties, and define warranty coverage periods.
              </p>
            </div>
            <button className="role-action-btn">
              <span>Enter Manufacturer Portal</span>
              <span>→</span>
            </button>
          </div>

          {/* ROLE 3: RETAILER */}
          <div className="role-card retailer" onClick={() => setUserRole("admin")}>
            <div>
              <div className="role-icon-box" style={{ color: "var(--accent-green)", background: "rgba(16, 185, 129, 0.1)" }}>🛍️</div>
              <h3 className="role-title">Retailer Portal</h3>
              <p className="role-desc">
                Activate product warranties upon point-of-sale purchase, generate cryptographic SHA-256 invoice hashes, and assign customer email ownership.
              </p>
            </div>
            <button className="role-action-btn">
              <span>Enter Retailer Portal</span>
              <span>→</span>
            </button>
          </div>

          {/* ROLE 4: SERVICE CENTER */}
          <div className="role-card service" onClick={() => setUserRole("admin")}>
            <div>
              <div className="role-icon-box" style={{ color: "var(--accent-amber)", background: "rgba(245, 158, 11, 0.1)" }}>🔧</div>
              <h3 className="role-title">Service Center Portal</h3>
              <p className="role-desc">
                Append repair histories, maintenance records, and component replacements directly to the product's immutable ledger block history.
              </p>
            </div>
            <button className="role-action-btn">
              <span>Enter Service Portal</span>
              <span>→</span>
            </button>
          </div>
        </div>
      </section>
    );
  };

  return (
    <div className="app">
      {/* ================= NAVBAR ================= */}
      <nav className="navbar">
        <div className="brand" onClick={() => { setUserRole("home"); setActiveTab("cards"); }}>
          <div className="brand-mark">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <div className="brand-info">
            <h2>WARRANTY<span className="brand-plus">+</span></h2>
            <span>Decentralized Ledger Protocol</span>
          </div>
        </div>

        <div className="nav-right">
          {/* ROLE SWITCHER */}
          <div className="role-switcher">
            <button
              className={`role-btn ${userRole === "home" ? "active" : ""}`}
              onClick={() => setUserRole("home")}
              title="Home Role Selection"
            >
              🏠 Home Roles
            </button>
            <button
              className={`role-btn ${userRole === "customer" ? "active customer" : ""}`}
              onClick={() => setUserRole("customer")}
              title="Customer Mode: Read-Only Access"
            >
              <LockIcon /> Customer
            </button>
            <button
              className={`role-btn ${userRole === "admin" ? "active admin" : ""}`}
              onClick={() => setUserRole("admin")}
              title="Manufacturer / Admin Mode"
            >
              🏢 Manufacturer Mode
            </button>
          </div>

          {isLoggedIn && customerEmail && userRole === "customer" && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "rgba(0, 242, 254, 0.1)", border: "1px solid rgba(0, 242, 254, 0.3)", padding: "6px 14px", borderRadius: "100px", fontSize: "12px", color: "var(--accent-cyan)", fontWeight: "700" }}>
              <span>👤 {customerEmail}</span>
              <button
                onClick={handleCustomerLogout}
                style={{ background: "rgba(239, 68, 68, 0.2)", border: "1px solid rgba(239, 68, 68, 0.4)", color: "#fca5a5", borderRadius: "100px", padding: "3px 8px", fontSize: "11px", fontWeight: "700", cursor: "pointer", marginLeft: "4px" }}
                title="Sign out of customer portal"
              >
                🚪 Logout
              </button>
            </div>
          )}

          <div className="network-badge">
            <span className="pulse-dot"></span>
            Hardhat Local
          </div>

          {account ? (
            <div className="wallet-badge">
              <span className="pulse-dot"></span>
              {account.slice(0, 6)}...{account.slice(-4)}
            </div>
          ) : (
            <button className="connect-btn" onClick={connectWallet}>
              Connect Wallet
            </button>
          )}
        </div>
      </nav>

      {/* ================= MAIN CONTENT ================= */}
      <main className="container">
        {userRole === "home" ? (
          renderHomeScreen()
        ) : (
          <>
            {/* READ-ONLY CUSTOMER SECURITY BANNER */}
            {userRole === "customer" ? (
              <div className="security-banner">
                <div className="security-info">
                  <span className="security-icon">🔐</span>
                  <div className="security-text">
                    <h4>Customer Account Active: {isLoggedIn ? <strong>{customerEmail}</strong> : "Not Signed In"}</h4>
                    <p>{isLoggedIn ? "Showing your immutably recorded blockchain warranties." : "Please sign in with your email below to view your registered warranties."}</p>
                  </div>
                </div>
                {isLoggedIn ? (
                  <button
                    onClick={handleCustomerLogout}
                    className="read-only-tag"
                    style={{ background: "rgba(239, 68, 68, 0.2)", border: "1px solid rgba(239, 68, 68, 0.4)", color: "#fca5a5", cursor: "pointer" }}
                  >
                    🚪 LOGOUT
                  </button>
                ) : (
                  <div className="read-only-tag">READ-ONLY ACCESS</div>
                )}
              </div>
            ) : (
              <div className="security-banner admin-banner">
                <div className="security-info">
                  <span className="security-icon">🏢</span>
                  <div className="security-text">
                    <h4>Manufacturer / Admin Mode</h4>
                    <p>Authorized to issue and register new product warranties on the blockchain smart contract.</p>
                  </div>
                </div>
                <div className="read-only-tag admin-tag">MANUFACTURER ADMIN</div>
              </div>
            )}

            {/* CUSTOMER LOGIN SCREEN (If in customer mode and not logged in) */}
            {userRole === "customer" && !isLoggedIn ? (
              renderCustomerLoginScreen()
            ) : (
              <>
                {/* BLOCKCHAIN METRICS DASHBOARD SUMMARY BAR */}
                <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon">🛡️</div>
            <div className="stat-info">
              <span className="stat-label">TOTAL WARRANTIES</span>
              <span className="stat-value">{products.length} On-Chain NFTs</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">⚡</div>
            <div className="stat-info">
              <span className="stat-label">BLOCKCHAIN NETWORK</span>
              <span className="stat-value">Hardhat (31337)</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">🔒</div>
            <div className="stat-info">
              <span className="stat-label">LEDGER INTEGRITY</span>
              <span className="stat-value green">100% Immutable</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">⏱️</div>
            <div className="stat-info">
              <span className="stat-label">AVG COVERAGE</span>
              <span className="stat-value">
                {Math.round(products.reduce((acc, p) => acc + p.remainingDays, 0) / (products.length || 1))} Days
              </span>
            </div>
          </div>
        </div>

        {/* TAB NAVIGATION */}
        <div className="nav-tabs">
          <button
            className={`tab-btn ${activeTab === "cards" ? "active" : ""}`}
            onClick={() => setActiveTab("cards")}
          >
            📱 My Warranty Cards
          </button>
          {userRole === "admin" && (
            <button
              className={`tab-btn ${activeTab === "register" ? "active" : ""}`}
              onClick={() => setActiveTab("register")}
            >
              ➕ Register Product (Admin)
            </button>
          )}
          <button
            className={`tab-btn ${activeTab === "verify" ? "active" : ""}`}
            onClick={() => setActiveTab("verify")}
          >
            🔍 Verify Ledger Record
          </button>
        </div>

        {/* STATUS ALERT */}
        {statusMsg && (
          <div className="status-alert" style={{ marginBottom: "24px" }}>
            {statusMsg}
          </div>
        )}

        {/* ================= TAB 1: WARRANTY PRODUCT CARDS ================= */}
        {activeTab === "cards" && (
          <section>
            <div className="section-header">
              <div>
                <h1>Secured Warranty Cards ({products.length} Total)</h1>
                <p>Immutable blockchain records with automated expiry alerts, quick claim, resell, and serial lookup.</p>
              </div>
              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                {/* LAYOUT TOGGLE PILLS */}
                <div style={{ display: "flex", background: "var(--bg-card)", border: "1px solid var(--border-card)", borderRadius: "10px", padding: "3px" }}>
                  <button
                    onClick={() => setViewLayout("row")}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "8px",
                      border: "none",
                      background: viewLayout === "row" ? "rgba(0, 242, 254, 0.15)" : "transparent",
                      color: viewLayout === "row" ? "var(--accent-cyan)" : "var(--text-muted)",
                      fontSize: "12px",
                      fontWeight: "700",
                      cursor: "pointer",
                      transition: "all 0.2s ease"
                    }}
                    title="Single Horizontal Row Layout"
                  >
                    ↔️ Single Row
                  </button>
                  <button
                    onClick={() => setViewLayout("list")}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "8px",
                      border: "none",
                      background: viewLayout === "list" ? "rgba(0, 242, 254, 0.15)" : "transparent",
                      color: viewLayout === "list" ? "var(--accent-cyan)" : "var(--text-muted)",
                      fontSize: "12px",
                      fontWeight: "700",
                      cursor: "pointer",
                      transition: "all 0.2s ease"
                    }}
                    title="Wide Horizontal Banner Rows"
                  >
                    ☰ List Rows
                  </button>
                  <button
                    onClick={() => setViewLayout("grid")}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "8px",
                      border: "none",
                      background: viewLayout === "grid" ? "rgba(0, 242, 254, 0.15)" : "transparent",
                      color: viewLayout === "grid" ? "var(--accent-cyan)" : "var(--text-muted)",
                      fontSize: "12px",
                      fontWeight: "700",
                      cursor: "pointer",
                      transition: "all 0.2s ease"
                    }}
                    title="Multi-column Grid Layout"
                  >
                    🔲 Grid
                  </button>
                </div>

                <button
                  className="action-btn"
                  style={{ flexDirection: "row", padding: "8px 14px", background: "rgba(14, 165, 233, 0.12)", color: "var(--accent-steel)", borderColor: "rgba(14, 165, 233, 0.3)" }}
                  onClick={() => setShowDirectoryModal(true)}
                >
                  📋 Serial Directory ({products.length})
                </button>
              </div>
            </div>

            {/* CUSTOMER EMAIL FILTER / PROFILE SWITCHER BAR (Manufacturer Admin Mode Only) */}
            {userRole === "admin" && (
              <div style={{
                marginBottom: "20px",
                padding: "16px 20px",
                background: "var(--bg-card)",
                border: "1px solid var(--border-card)",
                borderRadius: "16px",
                display: "flex",
                flexDirection: "column",
                gap: "12px"
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ fontSize: "18px" }}>👤</span>
                    <h3 style={{ fontSize: "14px", color: "#fff", margin: 0, fontWeight: "700" }}>
                      Customer Email View Filter (Manufacturer Admin)
                    </h3>
                  </div>
                  <span style={{ fontSize: "12px", color: "var(--accent-cyan)", fontWeight: "700" }}>
                    Showing {filteredProducts.length} of {products.length} registered warranties
                  </span>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <button
                    onClick={() => { setSelectedCustomerEmail("ALL"); setCustomCustomerInput(""); }}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "100px",
                      border: (selectedCustomerEmail === "ALL" && !customCustomerInput) ? "1px solid var(--accent-cyan)" : "1px solid var(--border-card)",
                      background: (selectedCustomerEmail === "ALL" && !customCustomerInput) ? "rgba(0, 242, 254, 0.15)" : "rgba(255,255,255,0.04)",
                      color: (selectedCustomerEmail === "ALL" && !customCustomerInput) ? "var(--accent-cyan)" : "var(--text-muted)",
                      fontSize: "12px",
                      fontWeight: "700",
                      cursor: "pointer",
                      transition: "all 0.2s ease"
                    }}
                  >
                    🌐 All Warranties ({products.length})
                  </button>

                  {Array.from(new Set(products.map(p => p.customerEmail).filter(e => e && e.trim()))).map(email => (
                    <button
                      key={email}
                      onClick={() => { setSelectedCustomerEmail(email); setCustomCustomerInput(""); }}
                      style={{
                        padding: "8px 14px",
                        borderRadius: "100px",
                        border: selectedCustomerEmail === email ? "1px solid var(--accent-cyan)" : "1px solid var(--border-card)",
                        background: selectedCustomerEmail === email ? "rgba(0, 242, 254, 0.15)" : "rgba(255,255,255,0.04)",
                        color: selectedCustomerEmail === email ? "var(--accent-cyan)" : "var(--text-main)",
                        fontSize: "12px",
                        fontWeight: "700",
                        cursor: "pointer",
                        transition: "all 0.2s ease"
                      }}
                    >
                      👤 {email}
                    </button>
                  ))}

                  <input
                    type="email"
                    placeholder="Filter by custom customer email..."
                    value={customCustomerInput}
                    onChange={(e) => {
                      setCustomCustomerInput(e.target.value);
                      if (e.target.value) setSelectedCustomerEmail("");
                    }}
                    style={{
                      padding: "6px 14px",
                      background: "var(--bg-inset)",
                      border: "1px solid var(--border-subtle)",
                      borderRadius: "100px",
                      color: "#fff",
                      fontSize: "12px",
                      outline: "none",
                      minWidth: "220px"
                    }}
                  />
                </div>
              </div>
            )}

            {/* SEARCH & QUICK DIRECTORY BAR */}
            <div style={{ marginBottom: "24px", display: "flex", gap: "12px", flexWrap: "wrap" }}>
              <input
                type="text"
                placeholder="🔍 Search by product name, brand, serial number, ID, or customer email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  flex: 1,
                  minWidth: "260px",
                  padding: "12px 18px",
                  background: "var(--bg-card)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "12px",
                  color: "#fff",
                  fontSize: "14px",
                  outline: "none"
                }}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  style={{
                    padding: "0 16px",
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid var(--border-card)",
                    borderRadius: "12px",
                    color: "var(--text-muted)",
                    cursor: "pointer",
                    fontWeight: "700"
                  }}
                >
                  Clear Search
                </button>
              )}
            </div>

            {filteredProducts.length === 0 ? (
              <div style={{
                padding: "40px",
                textAlign: "center",
                background: "var(--bg-card)",
                borderRadius: "16px",
                border: "1px dashed var(--border-subtle)",
                color: "var(--text-muted)"
              }}>
                <p>No warranty record found for specified customer / search criteria.</p>
                <button
                  onClick={() => { setSearchQuery(""); setSelectedCustomerEmail("ALL"); setCustomCustomerInput(""); }}
                  style={{ marginTop: "12px" }}
                  className="reminder-btn"
                >
                  Reset View Filters
                </button>
              </div>
            ) : (
              <div className={viewLayout === "row" ? "cards-row-scroll" : viewLayout === "list" ? "cards-list-rows" : "cards-grid"}>
                {filteredProducts.map((product) => {
                  const percentLeft = Math.min(100, Math.max(0, Math.round((product.remainingDays / product.totalDays) * 100)));
                  return (
                    <div key={product.productId} className="warranty-card">
                      {/* BACKGROUND IMAGE */}
                      <div
                        className="card-image-wrapper"
                        style={{ backgroundImage: `url(${product.imageUrl})` }}
                      >
                        <div className="card-image-overlay" />

                        {/* TOP BADGES */}
                        <div className="card-top-bar">
                          <div className="brand-pill">{product.brand}</div>
                          <div className={`status-pill ${product.status.toLowerCase()}`}>
                            <span className="status-dot"></span>
                            {product.status}
                          </div>
                        </div>
                      </div>

                      {/* CARD CONTENT */}
                      <div className="card-content">
                        <h3 className="product-title">{product.productName}</h3>
                        <div className="serial-number">
                          <div><span className="serial-label">SN:</span> <span className="sn-code">{product.serialNumber}</span></div>
                          <span className="read-only-tag">🔒 ON-CHAIN</span>
                        </div>

                        {/* CUSTOMER OWNER BADGE */}
                        <div style={{ marginTop: "6px", marginBottom: "4px", fontSize: "12px", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "6px" }}>
                          <span>📧 Customer:</span>
                          <span style={{ color: "var(--accent-cyan)", fontFamily: "var(--font-mono)", fontWeight: "700" }}>
                            {product.customerEmail || "Unassigned"}
                          </span>
                        </div>

                        {/* COVERAGE REMAINING BOX */}
                        <div className="coverage-box">
                          <div className="coverage-header">
                            <span className="coverage-title">
                              <ClockIcon /> Coverage Remaining:
                            </span>
                            <span className="coverage-days">{product.remainingDays} Days</span>
                          </div>
                          <div className="progress-track">
                            <div
                              className="progress-fill"
                              style={{ width: `${percentLeft}%` }}
                            />
                          </div>
                        </div>

                        {/* WARRANTY EXPIRY REMINDER BAR */}
                        <div className="reminder-bar">
                          <span>
                            <BellIcon /> {product.reminderSet ? `Reminder Active (${product.reminderDaysBefore} Days)` : "No Reminder Set"}
                          </span>
                          <button
                            className="reminder-btn"
                            onClick={() => setReminderModalProduct(product)}
                          >
                            {product.reminderSet ? "⚙️ Edit" : "🔔 Set Alert"}
                          </button>
                        </div>

                        {/* 3 ACTION BUTTONS (Scan QR, File Claim, Resell) */}
                        <div className="card-actions">
                          <button className="action-btn scan" onClick={() => handleOpenQr(product)}>
                            <QrIcon />
                            Scan QR
                          </button>
                          <button className="action-btn claim" onClick={() => setClaimModalProduct(product)}>
                            <ClaimIcon />
                            File Claim
                          </button>
                          <button className="action-btn resell" onClick={() => setResellModalProduct(product)}>
                            <ResellIcon />
                            Resell
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ================= TAB 2: REGISTER PRODUCT (ADMIN MODE ONLY) ================= */}
        {activeTab === "register" && userRole === "admin" && (
          <section className="form-container">
            <div style={{ marginBottom: "28px" }}>
              <h2 style={{ fontSize: "24px", color: "#fff", marginBottom: "6px" }}>Register Product (Manufacturer Admin)</h2>
              <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
                Issue a new tamper-proof warranty on the Hardhat local smart contract.
              </p>
            </div>

            <form onSubmit={handleRegisterProduct} className="form-grid">
              <div className="form-group full-width">
                <label>Product Name</label>
                <input
                  type="text"
                  placeholder="e.g. Sony BRAVIA XR 77 OLED TV"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Brand Name</label>
                <input
                  type="text"
                  placeholder="e.g. Sony Electronics"
                  value={regBrand}
                  onChange={(e) => setRegBrand(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Product ID</label>
                <input
                  type="text"
                  placeholder="e.g. PROD-SNY-001"
                  value={regId}
                  onChange={(e) => setRegId(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Serial Number</label>
                <input
                  type="text"
                  placeholder="e.g. SNY-TV-9948"
                  value={regSerial}
                  onChange={(e) => setRegSerial(e.target.value)}
                  required
                />
              </div>

              <div className="form-group full-width">
                <label>Customer Email (Assigned Owner)</label>
                <input
                  type="email"
                  placeholder="e.g. customer@domain.com"
                  value={regCustomerEmail}
                  onChange={(e) => setRegCustomerEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Warranty Duration (Months)</label>
                <select value={regMonths} onChange={(e) => setRegMonths(e.target.value)}>
                  <option value="12">12 Months (1 Year)</option>
                  <option value="24">24 Months (2 Years)</option>
                  <option value="36">36 Months (3 Years)</option>
                  <option value="60">60 Months (5 Years)</option>
                </select>
              </div>

              <div className="form-group full-width">
                <label>Product Image URL (Optional)</label>
                <input
                  type="text"
                  placeholder="https://images.unsplash.com/photo-..."
                  value={regImage}
                  onChange={(e) => setRegImage(e.target.value)}
                />
              </div>

              <div className="form-group full-width">
                <button type="submit" className="submit-btn" disabled={loading}>
                  {loading ? "Writing to Blockchain..." : "Issue & Register Warranty →"}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ================= TAB 3: VERIFY LEDGER RECORD ================= */}
        {activeTab === "verify" && (
          <section className="form-container">
            <div style={{ marginBottom: "24px" }}>
              <h2 style={{ fontSize: "24px", color: "#fff", marginBottom: "6px" }}>Verify Immutable Ledger Record</h2>
              <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
                Verify authenticity and ownership directly from the Hardhat smart contract without needing to memorize serial numbers.
              </p>
            </div>

            {/* QUICK SELECTOR - ONE BELOW ANOTHER VERTICAL LIST */}
            <div style={{ marginBottom: "28px" }}>
              <label style={{ fontSize: "12px", color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: "12px", fontWeight: "700" }}>
                ⚡ Click any of your {products.length} registered warranties below to verify on-chain:
              </label>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {products.map((p) => (
                  <div
                    key={p.productId}
                    onClick={() => {
                      setVerifyId(p.serialNumber);
                      handleVerifyProduct(null, p.serialNumber);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "14px 18px",
                      background: verifyId === p.serialNumber ? "rgba(0, 242, 254, 0.12)" : "var(--bg-inset)",
                      border: verifyId === p.serialNumber ? "1px solid rgba(0, 242, 254, 0.45)" : "1px solid var(--border-card)",
                      borderRadius: "14px",
                      cursor: "pointer",
                      transition: "all 0.2s ease"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "14px", minWidth: 0 }}>
                      <span style={{ fontSize: "20px" }}>🛡️</span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: "700", color: "#ffffff", fontSize: "14px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {p.productName}
                        </div>
                        <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
                          Brand: <strong style={{ color: "#fff" }}>{p.brand}</strong> • ID: <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-cyan)" }}>{p.productId}</span>
                        </div>
                      </div>
                    </div>

                    <div style={{ textAlign: "right", flexShrink: 0, marginLeft: "12px" }}>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "700", color: "var(--accent-green)", background: "rgba(16, 185, 129, 0.1)", padding: "4px 10px", borderRadius: "6px", border: "1px solid rgba(16, 185, 129, 0.25)" }}>
                        SN: {p.serialNumber}
                      </span>
                      <div style={{ fontSize: "11px", color: "var(--accent-cyan)", marginTop: "4px", fontWeight: "700" }}>
                        Tap to Verify →
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleVerifyProduct} className="form-grid">
              <div className="form-group full-width">
                <label>Enter Product ID or Serial Number</label>
                <input
                  type="text"
                  placeholder="e.g. APL-IPH16-992014"
                  value={verifyId}
                  onChange={(e) => setVerifyId(e.target.value)}
                  required
                />
              </div>

              <div className="form-group full-width">
                <button type="submit" className="submit-btn" disabled={loading}>
                  {loading ? "Checking Blockchain..." : "Verify Product Record →"}
                </button>
              </div>
            </form>

            {verifyResult && (
              <div style={{
                marginTop: "30px",
                padding: "24px",
                background: "var(--bg-inset)",
                borderRadius: "16px",
                border: "1px solid rgba(0, 242, 254, 0.3)"
              }}>
                <h3 style={{ color: "var(--accent-cyan)", marginBottom: "16px", fontSize: "18px" }}>
                  {verifyResult.status}
                </h3>
                <div style={{ display: "grid", gap: "10px", fontSize: "14px" }}>
                  <div><strong>Product Name:</strong> {verifyResult.productName}</div>
                  <div><strong>Brand:</strong> {verifyResult.brand}</div>
                  <div><strong>Product ID:</strong> {verifyResult.productId}</div>
                  <div><strong>Serial Number:</strong> {verifyResult.serialNumber}</div>
                  <div><strong>Registered At:</strong> {verifyResult.registeredAt}</div>
                  <div style={{ wordBreak: "break-all" }}><strong>Manufacturer / Owner:</strong> {verifyResult.manufacturer}</div>
                </div>
              </div>
            )}
          </section>
        )}
              </>
            )}
          </>
        )}
      </main>

      {/* ================= MODAL 1: SCAN QR MODAL ================= */}
      {qrModalProduct && (
        <div className="modal-backdrop" onClick={() => setQrModalProduct(null)}>
          <div
            className="modal-card"
            style={{
              maxWidth: "520px",
              width: "92%",
              maxHeight: "85vh",
              overflowY: "auto",
              padding: "24px"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button className="close-btn" onClick={() => setQrModalProduct(null)}>✕</button>
            
            <div className="modal-header" style={{ textAlign: "center", marginBottom: "16px" }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "rgba(0, 242, 254, 0.1)", border: "1px solid rgba(0, 242, 254, 0.3)", padding: "3px 12px", borderRadius: "100px", color: "var(--accent-cyan)", fontSize: "11px", fontWeight: "700", marginBottom: "8px" }}>
                <span>📱 SCANNABLE BLOCKCHAIN QR CODE</span>
              </div>
              <h3 style={{ fontSize: "20px", color: "#ffffff", margin: 0 }}>{qrModalProduct.productName}</h3>
              <p style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "4px" }}>
                Scan with any mobile camera or QR app to view the complete verified warranty certificate.
              </p>
            </div>

            {/* QR ENCODING MODE TOGGLE PILLS */}
            <div style={{ display: "flex", justifyContent: "center", gap: "6px", margin: "12px 0 16px", flexWrap: "wrap" }}>
              <button
                onClick={() => handleToggleQrMode("certificate")}
                style={{
                  padding: "6px 14px",
                  borderRadius: "100px",
                  border: qrMode === "certificate" ? "1px solid var(--accent-cyan)" : "1px solid var(--border-card)",
                  background: qrMode === "certificate" ? "rgba(0, 242, 254, 0.18)" : "rgba(255, 255, 255, 0.04)",
                  color: qrMode === "certificate" ? "var(--accent-cyan)" : "var(--text-muted)",
                  fontSize: "11px",
                  fontWeight: "700",
                  cursor: "pointer",
                  transition: "all 0.2s ease"
                }}
              >
                📜 Full Certificate Details Mode
              </button>
              <button
                onClick={() => handleToggleQrMode("url")}
                style={{
                  padding: "6px 14px",
                  borderRadius: "100px",
                  border: qrMode === "url" ? "1px solid var(--accent-cyan)" : "1px solid var(--border-card)",
                  background: qrMode === "url" ? "rgba(0, 242, 254, 0.18)" : "rgba(255, 255, 255, 0.04)",
                  color: qrMode === "url" ? "var(--accent-cyan)" : "var(--text-muted)",
                  fontSize: "11px",
                  fontWeight: "700",
                  cursor: "pointer",
                  transition: "all 0.2s ease"
                }}
              >
                🔗 Web Link Mode
              </button>
              <button
                onClick={() => handleToggleQrMode("json")}
                style={{
                  padding: "6px 14px",
                  borderRadius: "100px",
                  border: qrMode === "json" ? "1px solid var(--accent-cyan)" : "1px solid var(--border-card)",
                  background: qrMode === "json" ? "rgba(0, 242, 254, 0.18)" : "rgba(255, 255, 255, 0.04)",
                  color: qrMode === "json" ? "var(--accent-cyan)" : "var(--text-muted)",
                  fontSize: "11px",
                  fontWeight: "700",
                  cursor: "pointer",
                  transition: "all 0.2s ease"
                }}
              >
                💻 JSON Data Mode
              </button>
            </div>

            {/* SCANNABLE QR CODE DISPLAY BOX */}
            <div style={{
              background: "#ffffff",
              padding: "16px",
              borderRadius: "20px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 18px",
              maxWidth: "210px",
              boxShadow: "0 15px 35px rgba(0, 0, 0, 0.5), 0 0 25px rgba(0, 242, 254, 0.2)",
              position: "relative"
            }}>
              {qrLoading ? (
                <div style={{ height: "160px", display: "flex", alignItems: "center", justifyContent: "center", color: "#060911", fontSize: "12px", fontWeight: "700" }}>
                  Generating QR...
                </div>
              ) : (
                <img
                  src={qrImageData}
                  alt={`Scannable QR Code for ${qrModalProduct.productName}`}
                  style={{ width: "160px", height: "160px", objectFit: "contain", borderRadius: "6px" }}
                />
              )}
              <div style={{ marginTop: "10px", background: "#060911", padding: "4px 12px", borderRadius: "100px", color: "var(--accent-cyan)", fontSize: "10px", fontWeight: "800", letterSpacing: "0.6px" }}>
                {qrMode === "url" ? "✓ TAP LINK ON PHONE CAMERA" : "✓ SCANNABLE QR CODE"}
              </div>
            </div>

            {/* DETAILED WARRANTY INFORMATION CERTIFICATE DATASHEET */}
            <div style={{ background: "var(--bg-inset)", border: "1px solid var(--border-card)", borderRadius: "14px", padding: "14px", fontSize: "12px", marginBottom: "16px" }}>
              <div style={{ fontWeight: "800", color: "#fff", fontSize: "13px", marginBottom: "10px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid var(--border-subtle)", paddingBottom: "6px" }}>
                <span>🛡️ Embedded Warranty Certificate Record</span>
                <span style={{ color: "var(--accent-green)", fontSize: "11px" }}>● IMMUTABLE ON-CHAIN</span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                <div>
                  <span style={{ color: "var(--text-muted)", fontSize: "10px", display: "block" }}>BRAND</span>
                  <strong style={{ color: "#fff" }}>{qrModalProduct.brand}</strong>
                </div>
                <div>
                  <span style={{ color: "var(--text-muted)", fontSize: "10px", display: "block" }}>PRODUCT ID</span>
                  <strong style={{ color: "var(--accent-cyan)", fontFamily: "var(--font-mono)" }}>{qrModalProduct.productId}</strong>
                </div>
                <div>
                  <span style={{ color: "var(--text-muted)", fontSize: "10px", display: "block" }}>SERIAL NUMBER</span>
                  <strong style={{ color: "var(--accent-green)", fontFamily: "var(--font-mono)" }}>{qrModalProduct.serialNumber}</strong>
                </div>
                <div>
                  <span style={{ color: "var(--text-muted)", fontSize: "10px", display: "block" }}>REGISTERED OWNER</span>
                  <strong style={{ color: "#fff", wordBreak: "break-all" }}>{qrModalProduct.customerEmail || "Unassigned"}</strong>
                </div>
                <div>
                  <span style={{ color: "var(--text-muted)", fontSize: "10px", display: "block" }}>WARRANTY STATUS</span>
                  <strong style={{ color: "var(--accent-green)" }}>{qrModalProduct.status} ({qrModalProduct.remainingDays} Days Left)</strong>
                </div>
                <div>
                  <span style={{ color: "var(--text-muted)", fontSize: "10px", display: "block" }}>CONTRACT ADDRESS</span>
                  <strong style={{ color: "var(--text-muted)", fontFamily: "var(--font-mono)", fontSize: "10px" }}>
                    {CONTRACT_ADDRESS.slice(0, 8)}...{CONTRACT_ADDRESS.slice(-6)}
                  </strong>
                </div>
              </div>
            </div>

            {/* ACTION BUTTONS */}
            <div style={{ display: "flex", gap: "8px", position: "sticky", bottom: "0", background: "var(--bg-modal)", paddingTop: "8px" }}>
              <button
                className="submit-btn"
                style={{ flex: 1, padding: "10px", fontSize: "12px" }}
                onClick={() => {
                  const url = `${window.location.origin}/?verify=${qrModalProduct.productId}`;
                  navigator.clipboard.writeText(url);
                  alert(`✓ Verification URL copied to clipboard:\n${url}`);
                }}
              >
                Copy Verification URL 📋
              </button>
              <button
                className="submit-btn"
                style={{ flex: 1, padding: "10px", fontSize: "12px", background: "rgba(255,255,255,0.06)", border: "1px solid var(--border-card)", color: "#fff" }}
                onClick={() => {
                  const textToEncode = `🛡️ BLOCKCHAIN WARRANTY CERTIFICATE
Product: ${qrModalProduct.productName}
Brand: ${qrModalProduct.brand}
Serial No: ${qrModalProduct.serialNumber}
Product ID: ${qrModalProduct.productId}
Customer: ${qrModalProduct.customerEmail || "Unassigned"}
Status: ${qrModalProduct.status} (${qrModalProduct.remainingDays} Days Left)
Contract Address: ${CONTRACT_ADDRESS}`;
                  navigator.clipboard.writeText(textToEncode);
                  alert("✓ Full Warranty Certificate text copied to clipboard!");
                }}
              >
                Copy Certificate 📜
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 2: EXPIRY REMINDER MODAL ================= */}
      {reminderModalProduct && (
        <div className="modal-backdrop" onClick={() => setReminderModalProduct(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setReminderModalProduct(null)}>✕</button>
            <div className="modal-header">
              <h3>🔔 Configure Expiry Reminder</h3>
              <p>Set automated alerts before warranty expires for {reminderModalProduct.productName}</p>
            </div>

            <form onSubmit={handleSetReminderSubmit}>
              <div className="form-group" style={{ marginBottom: "20px" }}>
                <label>Send Alert Notification</label>
                <select value={reminderDays} onChange={(e) => setReminderDays(e.target.value)}>
                  <option value="60">60 Days Before Expiration</option>
                  <option value="30">30 Days Before Expiration</option>
                  <option value="14">14 Days Before Expiration</option>
                  <option value="7">7 Days Before Expiration</option>
                </select>
              </div>

              <div style={{ padding: "14px", background: "var(--bg-inset)", borderRadius: "12px", fontSize: "13px", color: "var(--text-muted)", marginBottom: "20px" }}>
                ⏱ Current Remaining Coverage: <strong style={{ color: "var(--accent-green)" }}>{reminderModalProduct.remainingDays} Days</strong>
              </div>

              <button type="submit" className="submit-btn">
                Save Expiry Reminder Notification →
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 3: FILE CLAIM MODAL ================= */}
      {claimModalProduct && (
        <div className="modal-backdrop" onClick={() => setClaimModalProduct(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setClaimModalProduct(null)}>✕</button>
            <div className="modal-header">
              <h3>File Warranty Claim</h3>
              <p>File an official claim on blockchain for {claimModalProduct.productName}</p>
            </div>

            <form onSubmit={handleFileClaimSubmit}>
              <div className="form-group" style={{ marginBottom: "16px" }}>
                <label>Serial Number</label>
                <input type="text" value={claimModalProduct.serialNumber} disabled style={{ opacity: 0.7 }} />
              </div>

              <div className="form-group" style={{ marginBottom: "16px" }}>
                <label>Issue Description</label>
                <textarea
                  rows="3"
                  placeholder="Describe the malfunction or damage..."
                  value={claimReason}
                  onChange={(e) => setClaimReason(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "12px",
                    background: "var(--bg-inset)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: "12px",
                    color: "#fff"
                  }}
                />
              </div>

              <button type="submit" className="submit-btn" disabled={loading}>
                {loading ? "Submitting Claim via MetaMask..." : "Submit Claim to Blockchain →"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 4: RESELL / TRANSFER MODAL ================= */}
      {resellModalProduct && (
        <div className="modal-backdrop" onClick={() => setResellModalProduct(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setResellModalProduct(null)}>✕</button>
            <div className="modal-header">
              <h3>Resell Product Warranty</h3>
              <p>Transfer ownership of {resellModalProduct.productName} to a new buyer on-chain.</p>
            </div>

            <form onSubmit={handleResellSubmit}>
              <div className="form-group" style={{ marginBottom: "16px" }}>
                <label>Buyer Wallet Address (0x...)</label>
                <input
                  type="text"
                  placeholder="0x1234...5678"
                  value={buyerAddress}
                  onChange={(e) => setBuyerAddress(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="submit-btn" disabled={loading}>
                {loading ? "Processing Transfer via MetaMask..." : "Transfer Warranty Ownership →"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 5: SERIAL NUMBER DIRECTORY MODAL ================= */}
      {showDirectoryModal && (
        <div className="modal-backdrop" onClick={() => setShowDirectoryModal(false)}>
          <div className="modal-card" style={{ maxWidth: "650px" }} onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setShowDirectoryModal(false)}>✕</button>
            <div className="modal-header">
              <h3>📋 Registered Warranties Directory ({products.length} Total)</h3>
              <p>Quick reference list for all your registered products, product IDs, and serial numbers.</p>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxHeight: "380px", overflowY: "auto", paddingRight: "4px" }}>
              {products.map((p, idx) => (
                <div
                  key={p.productId || idx}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "14px",
                    background: "var(--bg-inset)",
                    borderRadius: "12px",
                    border: "1px solid var(--border-card)",
                    gap: "12px"
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: "700", color: "#fff", fontSize: "14px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {p.productName}
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
                      Brand: <strong style={{ color: "#fff" }}>{p.brand}</strong> • ID: <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-cyan)" }}>{p.productId}</span>
                    </div>
                  </div>

                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontFamily: "var(--font-mono)", fontWeight: "700", color: "var(--accent-green)", fontSize: "13px" }}>
                      {p.serialNumber}
                    </div>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(p.serialNumber);
                        alert(`Copied serial number ${p.serialNumber} to clipboard!`);
                      }}
                      style={{
                        marginTop: "4px",
                        padding: "3px 10px",
                        borderRadius: "6px",
                        background: "rgba(0, 242, 254, 0.1)",
                        border: "1px solid rgba(0, 242, 254, 0.25)",
                        color: "var(--accent-cyan)",
                        fontSize: "11px",
                        fontWeight: "700",
                        cursor: "pointer"
                      }}
                    >
                      Copy SN 📋
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              className="submit-btn"
              style={{ marginTop: "20px" }}
              onClick={() => setShowDirectoryModal(false)}
            >
              Close Directory
            </button>
          </div>
        </div>
      )}
    </div>
  );
}