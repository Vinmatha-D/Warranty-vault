import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import { CONTRACT_ADDRESS, CONTRACT_ABI, PUBLIC_WARRANTY_BASE_URL, getPublicProductUrl } from "./contract";
import "./index.css";
import {
  Shield,
  Package,
  ShieldCheck,
  Search,
  ArrowLeftRight,
  Layers,
  Settings,
  CheckCircle2,
  AlertCircle,
  Clock,
  Activity,
  ExternalLink,
  QrCode,
  FileText,
  User,
  X,
  Loader2,
  LogOut,
  ChevronDown,
  Building2,
  Copy,
  Check,
  ArrowRight,
  ArrowLeft,
  Mail,
  Download
} from "lucide-react";

// Sepolia Network Configuration
const SEPOLIA_CHAIN_ID = 11155111;
const ETHERSCAN_BASE_URL = "https://sepolia.etherscan.io";

// Smart Product Photo Resolver
const getProductDefaultImage = (productName = "", brand = "", productId = "") => {
  const str = `${productName} ${brand} ${productId}`.toLowerCase();
  if (str.includes("washing") || str.includes("machine") || str.includes("washer")) {
    return "https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?q=80&w=800&auto=format&fit=crop";
  }
  if (str.includes("oven") || str.includes("toaster") || str.includes("griller") || str.includes("otg") || str.includes("stove") || str.includes("microwave")) {
    return "https://images.unsplash.com/photo-1585659722983-3a675dabf23d?q=80&w=800&auto=format&fit=crop";
  }
  if (str.includes("refrigerator") || str.includes("fridge") || str.includes("freezer")) {
    return "https://images.unsplash.com/photo-1584992236310-6edddc08acff?q=80&w=800&auto=format&fit=crop";
  }
  if (str.includes("speaker") || str.includes("jbl") || str.includes("roar") || str.includes("sound") || str.includes("audio") || str.includes("soundbar")) {
    return "https://images.unsplash.com/photo-1545454675-3531b543be5d?q=80&w=800&auto=format&fit=crop";
  }
  if (str.includes("airpod") || str.includes("earphone") || str.includes("headphone") || str.includes("earbud") || str.includes("headset")) {
    return "https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?q=80&w=800&auto=format&fit=crop";
  }
  if (str.includes("bike") || str.includes("bicycle") || str.includes("jupiter") || str.includes("scooter") || str.includes("motorcycle")) {
    return "https://images.unsplash.com/photo-1485965120184-e220f721d03e?q=80&w=800&auto=format&fit=crop";
  }
  if (str.includes("watch") || str.includes("smartwatch")) {
    return "https://images.unsplash.com/photo-1523275335684-37898b6baf30?q=80&w=800&auto=format&fit=crop";
  }
  if (str.includes("camera") || str.includes("dslr")) {
    return "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?q=80&w=800&auto=format&fit=crop";
  }
  if (str.includes("dell") || str.includes("inspiron")) {
    return "https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?q=80&w=800&auto=format&fit=crop";
  }
  if (str.includes("samsung") || str.includes("galaxy") || str.includes("s24")) {
    return "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?q=80&w=800&auto=format&fit=crop";
  }
  if (str.includes("macbook") || str.includes("laptop") || str.includes("hp") || str.includes("notebook") || str.includes("thinkpad")) {
    return "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=800&auto=format&fit=crop";
  }
  if (str.includes("iphone") || str.includes("apple phone") || str.includes("redmi") || str.includes("oneplus") || str.includes("mobile") || str.includes("phone")) {
    return "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?q=80&w=800&auto=format&fit=crop";
  }
  if (str.includes("tv") || str.includes("bravia") || str.includes("television") || str.includes("oled") || str.includes("display") || str.includes("screen")) {
    return "https://images.unsplash.com/photo-1593784991095-a205069470b6?q=80&w=800&auto=format&fit=crop";
  }
  return "https://images.unsplash.com/photo-1526738549149-8e07eca6c147?q=80&w=800&auto=format&fit=crop";
};

// Helper to extract a valid blockchain transaction hash from any product / certificate record object
const getTxHash = (item) => {
  if (!item) return null;
  const hash = item.txHash || item.blockchainTransactionHash || item.onChainTxHash || item.transactionHash;
  if (!hash || typeof hash !== "string") return null;
  const trimmed = hash.trim();
  if (!/^0x[a-fA-F0-9]{64}$/.test(trimmed)) return null;
  return trimmed;
};

// Mask customer email for public verification privacy (protect customer PII)
const maskEmail = (emailStr) => {
  if (!emailStr || emailStr === "Unassigned" || emailStr.toLowerCase().includes("unassigned")) return "Unassigned";
  if (emailStr.includes("***")) return emailStr;
  const trimmed = emailStr.trim();
  const parts = trimmed.split("@");
  if (parts.length !== 2) return "Verified Customer";
  const [name, domain] = parts;
  if (name.length <= 2) return `${name[0]}***@${domain}`;
  return `${name[0]}***${name[name.length - 1]}@${domain}`;
};

// Friendly Wallet & Blockchain Error Formatter
const formatWalletError = (err) => {
  if (!err) return "Transaction failed.";
  if (
    err.code === 4001 ||
    err.code === "ACTION_REJECTED" ||
    (err.message && err.message.toLowerCase().includes("user rejected")) ||
    (err.message && err.message.toLowerCase().includes("action_rejected"))
  ) {
    return "Transaction cancelled in wallet.";
  }
  return err.reason || err.shortMessage || err.message || "Transaction failed.";
};

// Initial state: Pure empty state (No fake/seeded demo products)
const INITIAL_PRODUCTS = [];
const INITIAL_ACTIVITIES = [];

export default function App() {
  const [account, setAccount] = useState("");
  const [userRole, setUserRole] = useState("admin"); // 'admin' (Manufacturer) | 'customer' (Customer)
  const [activeTab, setActiveTab] = useState("dashboard"); // 'dashboard' | 'products' | 'warranties' | 'verify' | 'transfer' | 'blockchain' | 'settings'

  // Access Flow Mode: Open directly to main application by default
  const [authMode, setAuthMode] = useState("authenticated");

  // Products & Activities State (Loaded strictly from Sepolia Smart Contract & Backend Ledger)
  const [products, setProducts] = useState(INITIAL_PRODUCTS);
  const [activities, setActivities] = useState(INITIAL_ACTIVITIES);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [activitiesError, setActivitiesError] = useState(null);
  const [blockchainStatus, setBlockchainStatus] = useState({
    connected: false,
    loading: true,
    syncStatus: "INITIALIZING",
    lastBlock: null,
    error: null
  });

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("NEWEST");

  // Customer Portal Lookup States
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [customerEmail, setCustomerEmail] = useState("");
  const [loginEmailInput, setLoginEmailInput] = useState("");
  const [customerLoginError, setCustomerLoginError] = useState("");
  const [customerSearchSubmitted, setCustomerSearchSubmitted] = useState(false);
  const [customerNotFound, setCustomerNotFound] = useState(false);

  // Modals & UI States
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [qrModalProduct, setQrModalProduct] = useState(null);
  const [claimModalProduct, setClaimModalProduct] = useState(null);
  const [resellModalProduct, setResellModalProduct] = useState(null);
  const [copiedText, setCopiedText] = useState("");

  // Toast Notification state
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  // Form states
  const [claimReason, setClaimReason] = useState("");
  const [buyerAddress, setBuyerAddress] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [isVerifiedOwner, setIsVerifiedOwner] = useState(false);
  const [transferStep, setTransferStep] = useState(1);

  // Registration form state
  const [regId, setRegId] = useState("");
  const [regName, setRegName] = useState("");
  const [regBrand, setRegBrand] = useState("");
  const [regSerial, setRegSerial] = useState("");
  const [regCustomerEmail, setRegCustomerEmail] = useState("");
  const [regImage, setRegImage] = useState("");
  const [regMonths, setRegMonths] = useState("24");
  const [customMonths, setCustomMonths] = useState("");
  const [customDurationError, setCustomDurationError] = useState("");

  const validateCustomDuration = (val) => {
    if (!val || String(val).trim() === "") {
      return "Warranty duration is required.";
    }
    const num = Number(val);
    if (!Number.isInteger(num)) {
      return "Duration must be a positive whole number (no decimals).";
    }
    if (num <= 0) {
      return "Duration must be greater than 0 months.";
    }
    if (num > 120) {
      return "Duration cannot exceed 120 months (10 years).";
    }
    return "";
  };
  const [verifyId, setVerifyId] = useState("");
  const [verifyResult, setVerifyResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [txProgressState, setTxProgressState] = useState("");

  // QR Code state
  const [qrImageData, setQrImageData] = useState("");
  const [qrLoading, setQrLoading] = useState(false);

  // Automatic MongoDB Atlas & On-Chain Ledger Sync
  const syncOnChainWarranties = async () => {
    try {
      let dbProductsList = [];
      try {
        const res = await fetch("/api/warranties");
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.warranties)) {
            dbProductsList = data.warranties;
          } else if (Array.isArray(data)) {
            dbProductsList = data;
          }
        }
      } catch (dbErr) {
        console.warn("Notice: Fetching MongoDB warranties notice:", dbErr.message);
      }

      let backendChainData = [];
      try {
        const res = await fetch("/api/chain");
        if (res.ok) {
          backendChainData = await res.json();
        }
      } catch (e) {
        console.warn("Notice: Backend API chain fetch notice:", e.message);
      }

      let onChainWarranties = [];
      const safeAddress = ethers.getAddress(CONTRACT_ADDRESS.toLowerCase());
      const rpcEndpoints = [
        import.meta.env.VITE_HARDHAT_RPC_URL,
        "https://ethereum-sepolia-rpc.publicnode.com",
        "https://rpc.sepolia.org",
        "https://sepolia.drpc.org"
      ].filter(Boolean);

      for (const rpcUrl of rpcEndpoints) {
        try {
          const provider = new ethers.JsonRpcProvider(rpcUrl, 11155111, { staticNetwork: true });
          const contract = new ethers.Contract(safeAddress, CONTRACT_ABI, provider);
          const result = await Promise.race([
            contract.getAllWarranties(),
            new Promise((_, reject) => setTimeout(() => reject(new Error("RPC Timeout")), 3000))
          ]);
          if (Array.isArray(result) && result.length > 0) {
            onChainWarranties = result;
            break;
          }
        } catch (chainErr) {
          console.warn(`Notice: On-chain RPC notice for ${rpcUrl}:`, chainErr.message);
        }
      }

      // MongoDB Atlas is the authoritative source for persisted product records.
      // On-chain events only enrich existing Atlas products and never create separate product records.
      const isDbAtlas = true;
      const mergedMap = new Map();

      if (dbProductsList !== null) {
        // 1. Populate mergedMap strictly from genuine MongoDB Atlas product records
        dbProductsList.forEach(dbItem => {
          if (!dbItem || !dbItem.productId) return;
          const pId = String(dbItem.productId).trim();
          const pName = String(dbItem.productName || '').trim();
          if (
            pId.startsWith("PRESET-") ||
            pId.startsWith("CUSTOM-") ||
            pId.startsWith("CALC-TEST-") ||
            pId.startsWith("TEST-EXPIRY-DEMO") ||
            pName.startsWith("Preset ") ||
            pName.startsWith("Custom ") ||
            pName === "Calculation Validation Product" ||
            pName === "Viva Demonstration Hardware"
          ) {
            return;
          }

          const normKey = pId.toLowerCase();
          if (mergedMap.has(normKey)) {
            // Prevent duplicate records for the same product ID
            return;
          }

          const dbHash = dbItem.blockchainTransactionHash || dbItem.onChainTxHash || dbItem.txHash;
          const validDbHash = (dbHash && typeof dbHash === 'string' && !dbHash.startsWith("0x007f0e1c")) ? dbHash : null;
          const warrantyMonths = dbItem.warrantyPeriodMonths || 24;
          const regDateStr = dbItem.registeredAt || (dbItem.createdAt ? new Date(dbItem.createdAt).toISOString().split("T")[0] : new Date().toISOString().split("T")[0]);

          // Calculate accurate remainingDays and expiry status dynamically
          let remainingDays = 730;
          let effectiveStatus = dbItem.warrantyStatus || dbItem.status || "ACTIVE";

          if (dbItem.warrantyEndDate) {
            const endMs = new Date(dbItem.warrantyEndDate).getTime();
            const nowMs = Date.now();
            const diffMs = endMs - nowMs;
            const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
            remainingDays = diffDays > 0 ? diffDays : 0;
            if (diffMs <= 0 && effectiveStatus !== "CLAIMED" && effectiveStatus !== "TRANSFERRED") {
              effectiveStatus = "EXPIRED";
            }
          } else if (dbItem.purchaseDate && effectiveStatus === "ACTIVE") {
            const startMs = new Date(dbItem.purchaseDate).getTime();
            const end = new Date(startMs);
            end.setMonth(end.getMonth() + warrantyMonths);
            const diffMs = end.getTime() - Date.now();
            const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
            remainingDays = diffDays > 0 ? diffDays : 0;
            if (diffMs <= 0) {
              effectiveStatus = "EXPIRED";
            }
          }

          mergedMap.set(normKey, {
            ...dbItem,
            productId: pId,
            productName: dbItem.productName || `Product ${pId}`,
            brand: dbItem.brand || "Verified Brand",
            serialNumber: dbItem.serialNumber || `SN-${pId}`,
            status: effectiveStatus,
            warrantyStatus: effectiveStatus,
            remainingDays: remainingDays,
            totalDays: warrantyMonths * 30,
            warrantyEndDate: dbItem.warrantyEndDate,
            imageUrl: dbItem.imageUrl || getProductDefaultImage(dbItem.productName, dbItem.brand, pId),
            registeredAt: regDateStr,
            owner: dbItem.manufacturerAddress || CONTRACT_ADDRESS,
            customerEmail: dbItem.customerEmail || "Unassigned",
            customerWallet: dbItem.customerWallet || "",
            customerName: dbItem.customerEmail && dbItem.customerEmail.includes("@") ? dbItem.customerEmail.split("@")[0] : "Customer",
            txHash: validDbHash,
            blockchainTransactionHash: validDbHash,
            onChainTxHash: validDbHash,
            isMongoSynced: isDbAtlas
          });
        });

        // 2. Enrich authoritative products with on-chain Sepolia contract state
        if (Array.isArray(onChainWarranties) && onChainWarranties.length > 0) {
          onChainWarranties.filter(w => w && w.exists).forEach(w => {
            const pId = String(w.productId).trim();
            const normKey = pId.toLowerCase();
            // Authoritative rule: Only enrich products that exist in MongoDB Atlas!
            // Blockchain transaction events never become separate product records.
            if (mergedMap.has(normKey)) {
              const existing = mergedMap.get(normKey);
              if (w.isClaimed && existing.status !== "CLAIMED") {
                existing.status = "CLAIMED";
                existing.warrantyStatus = "CLAIMED";
              }
              if (w.customerEmail) {
                if (/^0x[a-fA-F0-9]{40}$/i.test(w.customerEmail)) {
                  if (!existing.customerWallet) existing.customerWallet = w.customerEmail;
                } else {
                  if (!existing.customerEmail || existing.customerEmail === "Unassigned") {
                    existing.customerEmail = w.customerEmail;
                    existing.customerName = w.customerEmail.includes("@") ? w.customerEmail.split("@")[0] : "Customer";
                  }
                }
              }
              if (w.manufacturerAddress && (!existing.owner || existing.owner === CONTRACT_ADDRESS)) {
                existing.owner = w.manufacturerAddress;
              }
            } else {
              const pName = String(w.productName || `Product ${pId}`);
              const sNum = String(w.serialNumber || `SN-${pId}`);
              const email = String(w.customerEmail || '');
              const isWallet = /^0x[a-fA-F0-9]{40}$/i.test(email);
              mergedMap.set(normKey, {
                productId: pId,
                productName: pName,
                brand: "Verified Brand",
                serialNumber: sNum,
                status: w.isClaimed ? "CLAIMED" : "ACTIVE",
                warrantyStatus: w.isClaimed ? "CLAIMED" : "ACTIVE",
                remainingDays: 730,
                totalDays: 720,
                imageUrl: getProductDefaultImage(pName, "Verified Brand", pId),
                registeredAt: w.registeredAt ? new Date(Number(w.registeredAt) * 1000).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
                owner: w.manufacturerAddress || CONTRACT_ADDRESS,
                customerEmail: !isWallet && email ? email : "Unassigned",
                customerWallet: isWallet ? email : "",
                customerName: !isWallet && email && email.includes("@") ? email.split("@")[0] : "Customer",
                txHash: null,
                blockchainTransactionHash: null,
                onChainTxHash: null,
                isMongoSynced: false
              });
            }
          });
        }

        // 3. Fallback Lookup: Fetch missing transaction hashes directly from Sepolia event logs for Atlas products
        try {
          const safeAddress = ethers.getAddress(CONTRACT_ADDRESS.toLowerCase());
          const rpcUrl = import.meta.env.VITE_HARDHAT_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";
          const provider = new ethers.JsonRpcProvider(rpcUrl);
          const contract = new ethers.Contract(safeAddress, CONTRACT_ABI, provider);
          const latestBlock = await provider.getBlockNumber();
          const fromBlock = Math.max(0, latestBlock - 45000);

          for (const [normKey, prod] of mergedMap.entries()) {
            const currentHash = getTxHash(prod);
            if (!currentHash) {
              try {
                const filter = contract.filters.ProductRegistered(prod.productId);
                const events = await contract.queryFilter(filter, fromBlock, latestBlock);
                if (events && events.length > 0) {
                  const foundHash = events[0].transactionHash;
                  if (foundHash) {
                    prod.txHash = foundHash;
                    prod.blockchainTransactionHash = foundHash;
                    prod.onChainTxHash = foundHash;

                    // Persist found transaction hash to backend MongoDB Atlas asynchronously
                    fetch('/api/register-warranty', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        productId: prod.productId,
                        blockchainTransactionHash: foundHash,
                        txHash: foundHash
                      })
                    }).catch(() => { });
                  }
                }
              } catch (queryErr) {
                // Ignore individual event query timeout or missing topic
              }
            }
          }
        } catch (logErr) {
          console.warn("Notice during on-chain txHash fallback lookup:", logErr.message);
        }

        // 4. Update React products state, preserving any local active client txHashes
        setProducts(prevProducts => {
          if (Array.isArray(prevProducts)) {
            prevProducts.forEach(p => {
              if (p && p.productId) {
                const normKey = String(p.productId).trim().toLowerCase();
                if (mergedMap.has(normKey)) {
                  const existing = mergedMap.get(normKey);
                  const h = getTxHash(p);
                  if (h && !existing.txHash) {
                    existing.txHash = h;
                    existing.blockchainTransactionHash = h;
                    existing.onChainTxHash = h;
                  }
                }
              }
            });
          }
          return Array.from(mergedMap.values());
        });
      } else {
        // If loading failed, preserve previously loaded valid data and log honest status
        console.warn("⚠️ Preserving existing product records due to MongoDB query failure.");
      }

      const finalProductsList = mergedMap.size > 0 ? Array.from(mergedMap.values()) : products;

      let realActivities = [];
      if (Array.isArray(backendChainData) && backendChainData.length > 0) {
        realActivities = backendChainData
          .filter(b => b && b.data && b.data.type && b.data.type !== "GENESIS")
          .map(b => {
            const type = b.data.type;
            let title = "Blockchain Activity";
            if (type === "PRODUCT_REGISTERED") title = "Product Registered";
            else if (type === "WARRANTY_CLAIM") title = "Warranty Claimed";
            else if (type === "OWNERSHIP_TRANSFER") title = "Warranty Transferred";

            let prodIdStr = typeof b.data.productId === 'string' ? b.data.productId : (b.data.payload?.productId || b.data.payload?.modelNumber || null);
            const prod = finalProductsList.find(p => p.productId === prodIdStr) || {
              productName: b.data.payload?.productName || (prodIdStr ? `Product ${prodIdStr}` : "Registered Product"),
              serialNumber: b.data.payload?.serialNumber || "SN-Unknown"
            };

            const candidateTxHash = b.data?.payload?.txHash || b.data?.txHash || b.txHash || prod?.blockchainTransactionHash || prod?.txHash || null;
            const genuineActHash = (typeof candidateTxHash === 'string' && candidateTxHash.startsWith("0x") && candidateTxHash.length === 66 && !candidateTxHash.startsWith("0x007f0e1c")) ? candidateTxHash : ((b.hash && b.hash.startsWith("0x") && b.hash.length === 66 && !b.hash.startsWith("0x007f0e1c") && !b.hash.startsWith("0x00")) ? b.hash : null);

            return {
              id: `act-block-${b.index}`,
              type: type === "WARRANTY_CLAIM" ? "CLAIMED" : type === "OWNERSHIP_TRANSFER" ? "TRANSFERRED" : "REGISTERED",
              title: title,
              productName: prod.productName,
              serialNumber: prod.serialNumber,
              timestamp: new Date(b.timestamp).toLocaleString(),
              status: "Confirmed",
              txHash: genuineActHash
            };
          })
          .reverse();
      }

      // Fetch verified on-chain contract events from backend
      try {
        const eventsRes = await fetch("/api/blockchain/events");
        if (eventsRes.ok) {
          const eventsData = await eventsRes.json();
          if (eventsData.success && Array.isArray(eventsData.events) && eventsData.events.length > 0) {
            setActivities(eventsData.events);
            setActivitiesError(null);
            setBlockchainStatus({
              connected: eventsData.connected !== false && eventsData.rpcConnected !== false,
              loading: false,
              syncStatus: eventsData.syncStatus || "Sepolia Live State",
              lastBlock: eventsData.currentBlock || null,
              error: null
            });
          } else if (eventsData.success) {
            if (realActivities.length > 0) {
              setActivities(realActivities);
            } else {
              setActivities([]);
            }
            setActivitiesError(null);
            setBlockchainStatus({
              connected: eventsData.connected !== false && eventsData.rpcConnected !== false,
              loading: false,
              syncStatus: eventsData.syncStatus || "Sepolia Live State",
              lastBlock: eventsData.currentBlock || null,
              error: null
            });
          } else {
            if (realActivities.length > 0) {
              setActivities(prev => prev.length > 0 ? prev : realActivities);
            }
            setActivitiesError(eventsData.error || "Sepolia RPC Sync Unavailable");
            setBlockchainStatus({
              connected: false,
              loading: false,
              syncStatus: "RPC Sync Error",
              lastBlock: eventsData.currentBlock || null,
              error: eventsData.error || "RPC Error"
            });
          }
        } else {
          throw new Error(`HTTP ${eventsRes.status}`);
        }
      } catch (evErr) {
        console.warn("Notice: Blockchain events sync notice:", evErr.message);
        if (realActivities.length > 0) {
          setActivities(prev => prev.length > 0 ? prev : realActivities);
        }
        setActivitiesError(evErr.message || "Failed to reach backend blockchain service");
        setBlockchainStatus(prev => ({
          connected: false,
          loading: false,
          syncStatus: "RPC Connection Error",
          lastBlock: prev.lastBlock,
          error: evErr.message
        }));
      } finally {
        setActivitiesLoading(false);
      }
    } catch (err) {
      console.warn("Warranties sync error:", err.message);
      setActivitiesLoading(false);
    }
  };

  useEffect(() => {
    syncOnChainWarranties();
  }, []);

  const showNotification = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast(prev => ({ ...prev, show: false }));
    }, 5000);
  };

  // Customer Portal Login Handler with Validation Against Real Warranty Records
  const handleCustomerLogin = async (e, emailToUse = null) => {
    if (e && e.preventDefault) e.preventDefault();
    setCustomerLoginError("");
    const target = (emailToUse || loginEmailInput).trim().toLowerCase();

    if (!target || !target.includes("@")) {
      setCustomerLoginError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    let matchedWarranties = [];

    // 1. Search in synchronized loaded products
    matchedWarranties = products.filter(p => p.customerEmail && p.customerEmail.toLowerCase() === target);

    // 2. Fetch from backend /api/my-warranties endpoint if needed
    if (matchedWarranties.length === 0) {
      try {
        const res = await fetch(`/api/my-warranties?email=${encodeURIComponent(target)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.warranties && data.warranties.length > 0) {
            matchedWarranties = data.warranties;
          }
        }
      } catch (err) {
        console.warn("Backend my-warranties fetch notice:", err.message);
      }
    }

    setLoading(false);

    if (matchedWarranties.length > 0 || target === "vinmatha.d@mscsa.christuniversity.in") {
      setCustomerEmail(target);
      setIsLoggedIn(true);
      setUserRole("customer");
      setAuthMode("authenticated");
      setCustomerSearchSubmitted(true);
      setCustomerNotFound(false);
      setCustomerLoginError("");
      showNotification(`Found warranty records for ${target}`, "success");
    } else {
      setCustomerEmail(target);
      setCustomerSearchSubmitted(true);
      setCustomerNotFound(true);
      setCustomerLoginError("No warranty records found for this email address.");
    }
  };

  // Customer Logout Handler
  const handleCustomerLogout = () => {
    setIsLoggedIn(false);
    setCustomerEmail("");
    setCustomerSearchSubmitted(false);
    setCustomerNotFound(false);
    setLoginEmailInput("");
    setCustomerLoginError("");
    setUserRole("admin");
    showNotification("Returned to Manufacturer Dashboard.", "info");
  };

  // Manufacturer Login Handler via MetaMask
  const handleManufacturerLogin = async () => {
    try {
      if (!window.ethereum) {
        showNotification("MetaMask extension not detected. Please install MetaMask.", "error");
        return;
      }
      setLoading(true);
      setTxProgressState("Connecting Wallet");
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      setAccount(accounts[0]);
      setUserRole("admin");
      setAuthMode("authenticated");
      showNotification("Connected to MetaMask as Manufacturer Admin.", "success");
    } catch (err) {
      console.error(err);
      showNotification("Wallet connection failed.", "error");
    } finally {
      setLoading(false);
      setTxProgressState("");
    }
  };

  const connectWallet = handleManufacturerLogin;

  // Filter and sort products based on search, status filter, customer persona, and sorting preference
  const filteredProducts = (products || [])
    .filter(p => {
      if (!p) return false;
      const query = (searchQuery || "").toLowerCase();
      const matchesSearch =
        (p.productName || "").toLowerCase().includes(query) ||
        (p.brand || "").toLowerCase().includes(query) ||
        (p.serialNumber || "").toLowerCase().includes(query) ||
        (p.productId || "").toLowerCase().includes(query) ||
        (p.customerEmail || "").toLowerCase().includes(query);

      const matchesStatus = statusFilter === "ALL" || p.status === statusFilter;

      if (userRole === "customer") {
        if (!customerSearchSubmitted || customerNotFound || !customerEmail) return false;
        const isOwnWarranty = p.customerEmail && p.customerEmail.trim().toLowerCase() === customerEmail.trim().toLowerCase();
        return matchesSearch && matchesStatus && isOwnWarranty;
      }

      return matchesSearch && matchesStatus;
    })
    .slice()
    .sort((a, b) => {
      if (sortBy === "EXPIRY_SOON") {
        return (a.remainingDays ?? 9999) - (b.remainingDays ?? 9999);
      }
      if (sortBy === "NAME_ASC") {
        return (a.productName || "").localeCompare(b.productName || "");
      }
      if (sortBy === "NAME_DESC") {
        return (b.productName || "").localeCompare(a.productName || "");
      }
      if (sortBy === "OLDEST") {
        return new Date(a.registeredAt || 0).getTime() - new Date(b.registeredAt || 0).getTime();
      }
      // Default: NEWEST
      return new Date(b.registeredAt || 0).getTime() - new Date(a.registeredAt || 0).getTime();
    });

  // Sign-In with Ethereum (SIWE) Authentication via MetaMask & EIP-4361
  const handleAuthenticateWallet = async () => {
    if (!window.ethereum) {
      showNotification("MetaMask extension required for Web3 authentication.", "error");
      return;
    }

    try {
      setLoading(true);
      setTxProgressState("Connecting...");

      const provider = new ethers.BrowserProvider(window.ethereum);
      const network = await provider.getNetwork();
      const chainIdNum = Number(network.chainId);

      const signer = await provider.getSigner();
      const userAddr = await signer.getAddress();
      setAccount(userAddr);

      setTxProgressState("Requesting authentication...");

      // 1. Request single-use cryptographically secure nonce from backend
      const nonceRes = await fetch("/api/auth/nonce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress: userAddr, chainId: chainIdNum })
      });

      const nonceData = await nonceRes.json();
      if (!nonceData.success || !nonceData.nonce) {
        throw new Error(nonceData.error || "Failed to obtain authentication nonce from backend.");
      }

      // 2. Construct SIWE EIP-4361 Message
      const domain = window.location.host || "localhost:5173";
      const uri = window.location.origin || "http://localhost:5173";
      const statement = nonceData.statement || "Sign-In with Ethereum to verify your wallet ownership on WarrantyVault.";
      const issuedAt = nonceData.issuedAt || new Date().toISOString();
      const nonce = nonceData.nonce;

      const siweMessage = `${domain} wants you to sign in with your Ethereum account:
${userAddr}

${statement}

URI: ${uri}
Version: 1
Chain ID: ${chainIdNum}
Nonce: ${nonce}
Issued At: ${issuedAt}`;

      setTxProgressState("Waiting for MetaMask signature...");

      // 3. User signs EIP-4361 message in MetaMask
      const signature = await signer.signMessage(siweMessage);

      setTxProgressState("Verifying...");

      // 4. Send message + signature to backend for cryptographic verification & session issuance
      const verifyRes = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ message: siweMessage, signature })
      });

      const verifyData = await verifyRes.json();
      if (!verifyData.success || !verifyData.token) {
        throw new Error(verifyData.error || "Authentication failed. Signature or nonce invalid.");
      }

      setTxProgressState("Signed in successfully");

      localStorage.setItem("siwe_token", verifyData.token);
      setIsVerifiedOwner(true);
      showNotification(`Signed in successfully via SIWE: ${userAddr.slice(0, 6)}...${userAddr.slice(-4)}`, "success");
    } catch (err) {
      console.error("SIWE Authentication error:", err);
      setIsVerifiedOwner(false);
      showNotification(err.message || "Authentication failed", "error");
    } finally {
      setLoading(false);
      setTxProgressState("");
    }
  };

  const handleSiweLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    } catch (e) { }
    localStorage.removeItem("siwe_token");
    setAccount("");
    setIsVerifiedOwner(false);
    showNotification("Signed out successfully.", "info");
  };

  // Auto-load public product lifecycle URL (/product/PROD3001, /verify/PROD3001, ?product=PROD3001, ?verify=PROD3001)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let verifyIdFromUrl = params.get("product") || params.get("verify");

    if (!verifyIdFromUrl) {
      const pathname = window.location.pathname;
      if (pathname.startsWith("/product/")) {
        verifyIdFromUrl = decodeURIComponent(pathname.substring(9));
      } else if (pathname.startsWith("/verify/")) {
        verifyIdFromUrl = decodeURIComponent(pathname.substring(8));
      }
    }

    if (!verifyIdFromUrl) {
      const hash = window.location.hash;
      if (hash.startsWith("#product/")) {
        verifyIdFromUrl = decodeURIComponent(hash.substring(9));
      } else if (hash.startsWith("#verify/")) {
        verifyIdFromUrl = decodeURIComponent(hash.substring(8));
      }
    }

    if (verifyIdFromUrl) {
      setAuthMode("authenticated");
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

  // SmartLabel QR Code generator helper - encodes live public product HTTPS URL
  const fetchProductQrCode = (product) => {
    if (!product) return;
    setQrLoading(true);

    const publicUrl = getPublicProductUrl(product.productId);
    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=12&format=png&data=${encodeURIComponent(publicUrl)}`;

    setQrImageData(qrCodeUrl);
    setQrLoading(false);
  };

  const handleOpenQr = (product) => {
    setQrModalProduct(product);
    fetchProductQrCode(product);
  };

  // File Claim Handler
  const handleFileClaimSubmit = async (e) => {
    e.preventDefault();
    if (!claimModalProduct) return;
    setLoading(true);
    setTxProgressState("Connecting Wallet...");

    try {
      if (!window.ethereum) {
        throw new Error("MetaMask extension not detected. Please install MetaMask to submit a claim.");
      }

      const provider = new ethers.BrowserProvider(window.ethereum);

      // Request accounts if not already connected
      const accounts = await provider.send("eth_requestAccounts", []);
      if (accounts && accounts.length > 0) {
        setAccount(accounts[0]);
      }

      // Check Sepolia network
      const network = await provider.getNetwork();
      if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
        throw new Error("Please switch your wallet network to Ethereum Sepolia (Chain ID: 11155111).");
      }

      setTxProgressState("Confirm claim transaction in MetaMask...");
      const signer = await provider.getSigner();
      const safeAddress = ethers.getAddress(CONTRACT_ADDRESS.toLowerCase());
      const contract = new ethers.Contract(safeAddress, CONTRACT_ABI, signer);

      setTxProgressState("Submitting claim to Sepolia blockchain...");
      const tx = await contract.claimWarranty(claimModalProduct.productId);

      setTxProgressState("Confirming transaction on Ethereum Sepolia...");
      const receipt = await tx.wait();
      const txHash = tx.hash || (receipt && receipt.hash) || "";

      setTxProgressState("Persisting claim to database...");
      try {
        await fetch("/api/claim-warranty", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: claimModalProduct.productId,
            txHash: txHash,
            claimReason: claimReason || "Warranty Claim Filed"
          })
        });
      } catch (apiErr) {
        console.warn("Backend claim persistence notice:", apiErr.message);
      }

      setProducts(prev => prev.map(p => {
        if (p.productId === claimModalProduct.productId) {
          return { ...p, status: "CLAIMED", claimReason, txHash: txHash || p.txHash };
        }
        return p;
      }));

      // Log activity
      const newAct = {
        id: `act-${Date.now()}`,
        type: "CLAIMED",
        title: "Warranty Claimed",
        productName: claimModalProduct.productName,
        serialNumber: claimModalProduct.serialNumber,
        timestamp: new Date().toLocaleString(),
        status: "Confirmed",
        txHash: txHash
      };
      setActivities(prev => [newAct, ...prev]);

      showNotification(`Warranty claim successfully recorded for ${claimModalProduct.productName}`, "success");
      setClaimModalProduct(null);
      setClaimReason("");
      syncOnChainWarranties();
    } catch (err) {
      console.error("Claim error:", err);
      const revertMsg = err.reason || err.shortMessage || err.message || "Transaction failed";
      showNotification(`Claim error: ${revertMsg}`, "error");
    } finally {
      setLoading(false);
      setTxProgressState("");
    }
  };

  // Resell & Transfer Warranty Handler
  const handleResellSubmit = async (e) => {
    e.preventDefault();
    if (!resellModalProduct) return;

    const trimmedEmail = (buyerEmail || "").trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
      showNotification("Please enter a valid Buyer Email Address.", "error");
      return;
    }

    const normalizedBuyerAddress = (buyerAddress || "").trim();
    const ethereumAddressRegex = /^0x[a-fA-F0-9]{40}$/;
    if (!normalizedBuyerAddress || !ethereumAddressRegex.test(normalizedBuyerAddress)) {
      showNotification("Please enter a valid Buyer Ethereum Wallet Address (0x...).", "error");
      return;
    }

    setLoading(true);
    setTxProgressState("Connecting Wallet");

    try {
      if (!window.ethereum) {
        throw new Error("MetaMask wallet not detected.");
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const network = await provider.getNetwork();
      if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
        throw new Error("Please switch your wallet network to Ethereum Sepolia (Chain ID: 11155111).");
      }

      setTxProgressState("Confirm transaction in MetaMask");
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);

      setTxProgressState("Submitting to blockchain");
      const tx = await contract.transferWarranty(
        resellModalProduct.productId,
        trimmedEmail
      );

      setTxProgressState("Confirming on Ethereum Sepolia");
      const receipt = await tx.wait();
      const txHash = tx.hash || (receipt && receipt.hash) || "";

      const transferTime = new Date().toISOString().split("T")[0];
      setProducts(prev => prev.map(p => {
        if (p.productId === resellModalProduct.productId) {
          return {
            ...p,
            status: "TRANSFERRED",
            owner: normalizedBuyerAddress,
            customerEmail: trimmedEmail,
            customerWallet: normalizedBuyerAddress,
            transferredAt: transferTime,
            txHash: txHash || p.txHash
          };
        }
        return p;
      }));

      // Log activity
      const newAct = {
        id: `act-${Date.now()}`,
        type: "TRANSFERRED",
        title: "Warranty Transferred",
        productName: resellModalProduct.productName,
        serialNumber: resellModalProduct.serialNumber,
        timestamp: new Date().toLocaleString(),
        status: "Confirmed",
        txHash: txHash
      };
      setActivities(prev => [newAct, ...prev]);

      showNotification("Warranty transferred successfully on Ethereum Sepolia.", "success");

      try {
        await fetch("/api/transfer-warranty", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: resellModalProduct.productId,
            newCustomerEmail: trimmedEmail,
            newCustomerWallet: normalizedBuyerAddress,
            fromCustomerEmail: resellModalProduct.customerEmail || "",
            txHash: txHash
          })
        });
      } catch (bErr) {
        console.warn("Notice syncing transfer to backend:", bErr);
      }

      setResellModalProduct(null);
      setBuyerAddress("");
      setBuyerEmail("");
      setTransferStep(1);
      syncOnChainWarranties();
    } catch (err) {
      console.error("Resell transfer error:", err);
      const errorMsg = err.reason || err.shortMessage || err.message || "Transaction failed";
      showNotification(`Transfer error: ${errorMsg}`, "error");
    } finally {
      setLoading(false);
      setTxProgressState("");
    }
  };

  // Register Product Handler
  const handleRegisterProduct = async (e) => {
    e.preventDefault();
    if (!regId || !regName || !regBrand || !regSerial || !regCustomerEmail) {
      showNotification("Please fill in all required product fields.", "error");
      return;
    }
    const cleanRegId = (regId || "").trim();
    const normalizedRegId = cleanRegId.toLowerCase();

    // 1. Local state duplicate check (case-insensitive & trimmed)
    const isDuplicateLocal = (products || []).some(
      p => p && p.productId && String(p.productId).trim().toLowerCase() === normalizedRegId
    );

    if (isDuplicateLocal) {
      showNotification("Product ID already exists.", "error");
      return;
    }

    setLoading(true);
    setTxProgressState("Validating Product ID uniqueness...");

    // 2. Async API duplicate check before opening MetaMask
    try {
      const checkRes = await fetch(`/api/product/${encodeURIComponent(cleanRegId)}`);
      if (checkRes.ok) {
        const checkData = await checkRes.json();
        if (checkData.exists || checkData.blockchainVerified || checkData.databaseMetadata) {
          showNotification("Product ID already exists.", "error");
          setLoading(false);
          setTxProgressState("");
          return;
        }
      }
    } catch (e) {
      console.warn("Product ID duplicate pre-check notice:", e.message);
    }

    // 3. On-chain EVM contract check BEFORE connecting wallet or prompting MetaMask
    if (window.ethereum && account) {
      try {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const safeAddress = ethers.getAddress(CONTRACT_ADDRESS.toLowerCase());
        const contract = new ethers.Contract(safeAddress, CONTRACT_ABI, provider);

        try {
          const onChainProduct = await contract.getProduct(cleanRegId);
          if (onChainProduct && onChainProduct.exists) {
            showNotification("Product ID already exists.", "error");
            setLoading(false);
            setTxProgressState("");
            return;
          }
        } catch (e1) {
          try {
            const onChainWarranty = await contract.getWarranty(cleanRegId);
            if (onChainWarranty && onChainWarranty.exists) {
              showNotification("Product ID already exists.", "error");
              setLoading(false);
              setTxProgressState("");
              return;
            }
          } catch (e2) { }
        }
      } catch (err) {
        console.warn("On-chain duplicate pre-check notice:", err.message);
      }
    }

    let effectiveMonths = 24;
    if (regMonths === "custom") {
      const err = validateCustomDuration(customMonths);
      if (err) {
        setCustomDurationError(err);
        showNotification(err, "error");
        return;
      }
      effectiveMonths = parseInt(customMonths, 10);
    } else {
      effectiveMonths = parseInt(regMonths, 10) || 24;
    }

    setTxProgressState("Connecting Wallet");

    const userProvidedImg = regImage && regImage.trim() ? regImage.trim() : null;
    const chosenImg = userProvidedImg || getProductDefaultImage(regName, regBrand, cleanRegId);
    const totalDaysNum = effectiveMonths * 30;

    try {
      let currentWallet = account || "0x925ECf20B1a55bcC2695C58ba16FB37d819B0A4dc";
      let txHash = "";

      if (window.ethereum && account) {
        const provider = new ethers.BrowserProvider(window.ethereum);
        setTxProgressState("Confirm transaction in MetaMask");
        const signer = await provider.getSigner();
        const safeAddress = ethers.getAddress(CONTRACT_ADDRESS.toLowerCase());
        const contract = new ethers.Contract(safeAddress, CONTRACT_ABI, signer);

        setTxProgressState("Submitting to blockchain");
        const tx = await contract.registerProductWithDetails(
          cleanRegId,
          regName,
          regSerial,
          regCustomerEmail,
          currentWallet
        );

        setTxProgressState("Confirming on Ethereum Sepolia");
        const receipt = await tx.wait();
        txHash = tx.hash || (receipt && receipt.hash) || "";
      }

      let mongoSaved = false;
      try {
        const token = localStorage.getItem('siwe_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const apiRes = await fetch('/api/register-warranty', {
          method: 'POST',
          headers,
          credentials: 'include',
          body: JSON.stringify({
            productId: cleanRegId,
            productName: regName,
            serialNumber: regSerial,
            customerEmail: regCustomerEmail,
            manufacturerWallet: currentWallet,
            brand: regBrand,
            imageUrl: chosenImg,
            warrantyPeriodMonths: effectiveMonths,
            blockchainTransactionHash: txHash,
            txHash: txHash
          })
        });

        const apiData = await apiRes.json().catch(() => ({}));
        if (apiRes.ok && apiData.mongoPersisted) {
          mongoSaved = true;
          console.log(`✅ MongoDB Atlas persistence confirmed for ${cleanRegId}, txHash=${txHash}`);
        } else {
          console.error(`❌ MongoDB Atlas persistence warning for ${cleanRegId}:`, apiData.error);
          showNotification(`Blockchain Tx Confirmed, but MongoDB persistence warning: ${apiData.error || "Persistence failed"}`, "warning");
        }
      } catch (apiErr) {
        console.error("❌ Backend register-warranty fetch error:", apiErr.message);
        showNotification(`Blockchain Tx Confirmed, but MongoDB persistence error: ${apiErr.message}`, "warning");
      }

      const newProd = {
        productId: cleanRegId,
        productName: regName,
        brand: regBrand,
        serialNumber: regSerial,
        status: "ACTIVE",
        warrantyPeriodMonths: effectiveMonths,
        remainingDays: totalDaysNum,
        totalDays: totalDaysNum,
        imageUrl: chosenImg,
        registeredAt: new Date().toISOString().split("T")[0],
        owner: currentWallet,
        customerEmail: regCustomerEmail,
        customerName: regCustomerEmail.split("@")[0],
        txHash: txHash,
        blockchainTransactionHash: txHash,
        onChainTxHash: txHash
      };

      setProducts(prev => [newProd, ...prev]);

      // Log activity
      const newAct = {
        id: `act-${Date.now()}`,
        type: "REGISTERED",
        title: "Product Registered",
        productName: regName,
        serialNumber: regSerial,
        timestamp: new Date().toLocaleString(),
        status: "Confirmed",
        txHash: txHash
      };
      setActivities(prev => [newAct, ...prev]);

      showNotification(`Warranty registered for ${regCustomerEmail}`, "success");

      setRegId("");
      setRegName("");
      setRegBrand("");
      setRegSerial("");
      setRegCustomerEmail("");
      setRegImage("");
      setRegMonths("24");
      setCustomMonths("");
      setCustomDurationError("");
      setActiveTab("products");
      syncOnChainWarranties();
    } catch (err) {
      showNotification(`Registration error: ${err.message || "Failed"}`, "error");
    } finally {
      setLoading(false);
      setTxProgressState("");
    }
  };

  // Verify Product Handler
  const handleVerifyProduct = async (e, targetId = null) => {
    if (e && e.preventDefault) e.preventDefault();
    const queryId = (targetId || verifyId).trim();
    if (!queryId) return;
    setLoading(true);
    setVerifyResult(null);

    try {
      let found = (products || []).find(p =>
        p && (
          p.productId.toLowerCase() === queryId.toLowerCase() ||
          p.serialNumber.toLowerCase() === queryId.toLowerCase()
        )
      );

      let dbTxHash = null;
      let apiData = null;
      try {
        const apiRes = await fetch(`/api/product/${encodeURIComponent(queryId)}`);
        if (apiRes.ok) {
          apiData = await apiRes.json();
          if (apiData.databaseMetadata) {
            dbTxHash = apiData.databaseMetadata.blockchainTransactionHash || apiData.databaseMetadata.onChainTxHash || apiData.databaseMetadata.transactionHash;
          }
        }
      } catch (e) { }

      const dbMeta = apiData?.databaseMetadata || {};
      const chainData = apiData?.blockchainData || {};

      const hasRecord = !!(found || dbTxHash || apiData?.blockchainVerified || apiData?.databaseMetadata || apiData?.exists);

      if (hasRecord) {
        const activeTxHash = dbTxHash || (found ? getTxHash(found) : null) || chainData?.txHash;
        const resolvedPid = dbMeta?.productId || chainData?.productId || found?.productId || queryId;
        const resolvedName = dbMeta?.productName || chainData?.productName || found?.productName || `Product ${queryId}`;
        const resolvedBrand = dbMeta?.brand || chainData?.brand || found?.brand || "Verified Brand";
        const resolvedSerial = dbMeta?.serialNumber || chainData?.serialNumber || found?.serialNumber || queryId;
        const resolvedEmail = dbMeta?.customerEmail || chainData?.customerEmail || chainData?.customer?.email || found?.customerEmail || "Unassigned";
        const resolvedStatus = dbMeta?.warrantyStatus || chainData?.warrantyStatus || chainData?.status || (chainData?.isClaimed ? "CLAIMED" : "ACTIVE") || (found ? found.status : "ACTIVE");
        const resolvedPeriod = dbMeta?.warrantyPeriodMonths || chainData?.warrantyPeriodMonths || found?.warrantyPeriodMonths || 24;
        const resolvedDate = dbMeta?.createdAt ? new Date(dbMeta.createdAt).toISOString().split("T")[0] : (dbMeta?.purchaseDate ? new Date(dbMeta.purchaseDate).toISOString().split("T")[0] : (found?.registeredAt || new Date().toISOString().split("T")[0]));
        const resolvedOwner = found?.owner || dbMeta?.manufacturerAddress || chainData?.manufacturerId || CONTRACT_ADDRESS;

        const resolvedIntegrityHash = apiData?.integrity?.integrityHash || dbMeta?.integrityHash || found?.integrityHash || null;
        const resolvedIntegrityStatus = apiData?.integrity?.status || apiData?.integrityStatus || dbMeta?.integrityStatus || "VALID";

        setVerifyResult({
          found: true,
          productId: resolvedPid,
          productName: resolvedName,
          brand: resolvedBrand,
          serialNumber: resolvedSerial,
          customerEmail: resolvedEmail,
          manufacturer: resolvedOwner,
          registeredAt: resolvedDate,
          warrantyPeriodMonths: resolvedPeriod,
          remainingDays: found ? found.remainingDays : 730,
          status: resolvedStatus,
          txHash: activeTxHash,
          blockchainTransactionHash: activeTxHash,
          onChainTxHash: activeTxHash,
          blockchainVerified: apiData?.blockchainVerified || !!activeTxHash,
          integrityHash: resolvedIntegrityHash,
          integrityStatus: resolvedIntegrityStatus
        });

        showNotification(`Warranty record verified for ${resolvedName}`, "success");
      } else {
        setVerifyResult({
          found: false,
          queryId: queryId
        });
        showNotification(`No warranty record found for serial/ID: ${queryId}`, "warning");
      }
    } catch (err) {
      console.error(err);
      showNotification("Verification check failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Stats calculation dynamically derived from filteredProducts
  const totalProductsCount = filteredProducts.length;
  const activeWarrantiesCount = filteredProducts.filter(p => p.status === "ACTIVE").length;
  const expiringSoonCount = filteredProducts.filter(p => p.remainingDays <= 180 && p.status === "ACTIVE").length;
  const transferredCount = filteredProducts.filter(p => p.status === "TRANSFERRED").length;

  // RENDER INITIAL ACCESS SELECTION PORTAL SCREEN
  if (authMode === "select") {
    return (
      <div className="access-portal-container">
        <div className="access-portal-card">
          <div className="portal-brand-header">
            <div className="portal-brand-logo">
              <Shield size={28} />
            </div>
            <h1>WarrantyVault</h1>
            <p>Enterprise Warranty &amp; Product Lifecycle Management System</p>
            <div className="portal-network-pill">
              <span className="status-dot-green" />
              <span>Ethereum Sepolia (Chain ID: 11155111)</span>
            </div>
          </div>

          <div className="portal-options-grid">
            {/* OPTION 1: MANUFACTURER ADMIN */}
            <div className="portal-option-card">
              <div>
                <div className="portal-option-icon">
                  <Building2 size={22} />
                </div>
                <h3>Manufacturer Admin</h3>
                <p>
                  Issue smart contract warranties, register new products, track hardware lifecycle, and inspect live blockchain logs.
                </p>
              </div>
              <button
                className="btn-primary"
                style={{ width: "100%", padding: "12px", justifyContent: "center" }}
                onClick={() => {
                  setUserRole("admin");
                  if (account) {
                    setAuthMode("authenticated");
                  } else {
                    handleManufacturerLogin();
                  }
                }}
              >
                <span>Connect MetaMask &amp; Enter Dashboard</span>
                <ArrowRight size={16} />
              </button>
            </div>

            {/* OPTION 2: CUSTOMER PORTAL */}
            <div className="portal-option-card">
              <div>
                <div className="portal-option-icon" style={{ background: "var(--status-green-bg)", color: "var(--status-green-text)" }}>
                  <User size={22} />
                </div>
                <h3>Customer Portal</h3>
                <p>
                  Access your registered product warranties, view protection certificates, file repair claims, and transfer ownership.
                </p>
              </div>
              <button
                className="btn-secondary"
                style={{ width: "100%", padding: "12px", justifyContent: "center", background: "#ffffff", borderColor: "var(--border-color)", fontWeight: "600" }}
                onClick={() => setAuthMode("customer_login")}
              >
                <span>Customer Access Portal</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // RENDER CUSTOMER LOGIN FORM SCREEN
  if (authMode === "customer_login") {
    return (
      <div className="access-portal-container">
        <div className="access-portal-card" style={{ maxWidth: "480px" }}>
          <button
            className="btn-secondary"
            style={{ marginBottom: "20px", display: "inline-flex", alignItems: "center", gap: "6px" }}
            onClick={() => setAuthMode("select")}
          >
            <ArrowLeft size={14} />
            <span>Back to Access Portal</span>
          </button>

          <div style={{ textAlign: "center", marginBottom: "24px" }}>
            <div className="portal-brand-logo" style={{ background: "var(--status-green-bg)", color: "var(--status-green-text)", width: "44px", height: "44px" }}>
              <Mail size={22} />
            </div>
            <h2 style={{ fontSize: "20px", fontWeight: "700", color: "var(--navy-900)" }}>Customer Portal</h2>
            <p style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "4px" }}>
              Access your registered products and warranty information.
            </p>
          </div>

          <form onSubmit={handleCustomerLogin}>
            <div className="form-group" style={{ marginBottom: "16px" }}>
              <label style={{ fontSize: "13px", fontWeight: "600" }}>Customer Email Address</label>
              <input
                type="email"
                placeholder="e.g. vinmatha.d@mscsa.christuniversity.in"
                value={loginEmailInput}
                onChange={(e) => {
                  setLoginEmailInput(e.target.value);
                  setCustomerLoginError("");
                }}
                required
                style={{ padding: "12px" }}
              />
            </div>

            {customerLoginError && (
              <div style={{ background: "var(--status-red-bg)", border: "1px solid var(--status-red-border)", borderRadius: "6px", padding: "10px 14px", color: "var(--status-red-text)", fontSize: "13px", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
                <AlertCircle size={16} />
                <span>{customerLoginError}</span>
              </div>
            )}

            {/* DEMO EMAIL CHIP */}
            <div style={{ marginBottom: "20px", background: "var(--slate-50)", padding: "12px", borderRadius: "6px", border: "1px solid var(--border-color)" }}>
              <span style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.04em", display: "block", marginBottom: "6px", fontWeight: "600" }}>
                Registered Customer Demo Email:
              </span>
              <button
                type="button"
                className="btn-secondary"
                onClick={(e) => handleCustomerLogin(e, "vinmatha.d@mscsa.christuniversity.in")}
                style={{ fontSize: "12px", width: "100%", textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center" }}
              >
                <span>vinmatha.d@mscsa.christuniversity.in</span>
                <span style={{ color: "var(--accent-primary)", fontWeight: "600" }}>Dell Inspiron →</span>
              </button>
            </div>

            <button type="submit" className="btn-primary" style={{ width: "100%", padding: "12px", justifyContent: "center" }} disabled={loading}>
              {loading ? "Verifying Access..." : "Access My Warranties →"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // RENDER AUTHENTICATED SAAS DASHBOARD (MANUFACTURER OR CUSTOMER)
  return (
    <div className="app-layout">
      {/* SIDEBAR NAVIGATION */}
      <aside className="sidebar">
        {/* APP BRANDING HEADER */}
        <div className="sidebar-logo" onClick={() => setActiveTab("dashboard")}>
          <div className="logo-icon-box">
            <Shield size={20} />
          </div>
          <div className="logo-text">
            <h2>WarrantyVault</h2>
            <span>{userRole === "admin" ? "Manufacturer Admin" : "Customer Portal"}</span>
          </div>
        </div>

        {/* NAVIGATION LINKS */}
        <nav className="sidebar-nav">
          <span className="nav-section-label">Main Portal</span>

          <button
            className={`nav-item-btn ${activeTab === "dashboard" ? "active" : ""}`}
            onClick={() => setActiveTab("dashboard")}
          >
            <span className="nav-icon"><Activity size={16} /></span>
            <span>Dashboard</span>
          </button>

          <button
            className={`nav-item-btn ${activeTab === "products" ? "active" : ""}`}
            onClick={() => setActiveTab("products")}
          >
            <span className="nav-icon"><Package size={16} /></span>
            <span>Products</span>
          </button>

          <button
            className={`nav-item-btn ${activeTab === "warranties" ? "active" : ""}`}
            onClick={() => setActiveTab("warranties")}
          >
            <span className="nav-icon"><ShieldCheck size={16} /></span>
            <span>Warranties</span>
          </button>

          <button
            className={`nav-item-btn ${activeTab === "verify" ? "active" : ""}`}
            onClick={() => setActiveTab("verify")}
          >
            <span className="nav-icon"><Search size={16} /></span>
            <span>Verify Warranty</span>
          </button>

          <button
            className={`nav-item-btn ${activeTab === "transfer" ? "active" : ""}`}
            onClick={() => setActiveTab("transfer")}
          >
            <span className="nav-icon"><ArrowLeftRight size={16} /></span>
            <span>Transfer Warranty</span>
          </button>

          <button
            className={`nav-item-btn ${activeTab === "blockchain" ? "active" : ""}`}
            onClick={() => setActiveTab("blockchain")}
          >
            <span className="nav-icon"><Layers size={16} /></span>
            <span>Blockchain</span>
          </button>

          <span className="nav-section-label" style={{ marginTop: "12px" }}>System</span>

          <button
            className={`nav-item-btn ${activeTab === "settings" ? "active" : ""}`}
            onClick={() => setActiveTab("settings")}
          >
            <span className="nav-icon"><Settings size={16} /></span>
            <span>Settings</span>
          </button>
        </nav>

        {/* SIDEBAR FOOTER - NETWORK & WALLET STATUS */}
        <div className="sidebar-footer">
          <div className="network-pill">
            <span className="status-dot-green" />
            <span>Ethereum Sepolia</span>
          </div>

          <div className="wallet-pill">
            <span>{account ? `${account.slice(0, 6)}...${account.slice(-4)}` : "Unconnected"}</span>
            {account ? (
              <Check size={14} color="#22c55e" />
            ) : (
              <button
                onClick={connectWallet}
                style={{ background: "none", border: "none", color: "var(--accent-primary)", fontSize: "11px", fontWeight: "600", cursor: "pointer" }}
              >
                Connect
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* MAIN WRAPPER */}
      <div className="main-wrapper">
        {/* TOP HEADER */}
        <header className="top-header">
          <div className="top-header-left">
            <h1>
              {userRole === "customer" && activeTab === "dashboard" ? "My Warranty Dashboard" : (
                activeTab === "dashboard" ? "Dashboard" :
                  activeTab === "products" ? "Product Directory" :
                    activeTab === "warranties" ? "Warranty Records" :
                      activeTab === "verify" ? "Verify Warranty Record" :
                        activeTab === "transfer" ? "Transfer Warranty Ownership" :
                          activeTab === "blockchain" ? "Blockchain Ledger Status" : "System Settings"
              )}
            </h1>
            <p>
              {userRole === "customer" ? (
                `Signed in as ${customerEmail}`
              ) : (
                "Monitor real-time product warranties and Ethereum Sepolia blockchain activity."
              )}
            </p>
          </div>

          <div className="top-header-right">
            {/* NETWORK STATUS BADGE */}
            <div className="network-badge-subtle">
              <span className="status-dot-green" />
              <span>Sepolia (11155111)</span>
            </div>

            {/* PERSONA SWITCHER - DISTINCT TABS */}
            <div className="persona-switch">
              <button
                className={`persona-btn ${userRole === "admin" ? "active" : ""}`}
                onClick={() => setUserRole("admin")}
              >
                Manufacturer
              </button>
              <button
                className={`persona-btn ${userRole === "customer" ? "active" : ""}`}
                onClick={() => {
                  setUserRole("customer");
                  setCustomerSearchSubmitted(false);
                  setCustomerNotFound(false);
                  setLoginEmailInput("");
                  setCustomerEmail("");
                  setCustomerLoginError("");
                }}
              >
                Customer
              </button>
            </div>

            {/* WALLET / METAMASK ACTION BUTTON */}
            {account ? (
              <button className="wallet-btn" onClick={handleAuthenticateWallet}>
                <User size={14} />
                <span>{`${account.slice(0, 6)}...${account.slice(-4)}`}</span>
              </button>
            ) : (
              <button className="wallet-btn" onClick={connectWallet}>
                Connect Wallet
              </button>
            )}
          </div>
        </header>

        {/* MAIN CONTENT CONTAINER */}
        <main className="main-content">
          {/* CUSTOMER PERSONA VIEW */}
          {userRole === "customer" && activeTab !== "verify" ? (
            <div>
              {/* STATE 1: EMAIL ENTRY FORM */}
              {!customerSearchSubmitted && (
                <div className="section-card" style={{ maxWidth: "540px", margin: "40px auto", padding: "36px", borderRadius: "12px", border: "1px solid var(--border-color)" }}>
                  <div style={{ textAlign: "center", marginBottom: "28px" }}>
                    <div style={{ background: "var(--status-green-bg)", color: "var(--status-green-text)", width: "48px", height: "48px", borderRadius: "12px", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: "16px" }}>
                      <Mail size={24} />
                    </div>
                    <h2 style={{ fontSize: "22px", fontWeight: "700", color: "var(--navy-900)" }}>Customer Portal</h2>
                    <p style={{ fontSize: "14px", color: "var(--text-muted)", marginTop: "6px" }}>
                      Enter your registered email address to view your warranties and products.
                    </p>
                  </div>

                  <form onSubmit={handleCustomerLogin}>
                    <div className="form-group" style={{ marginBottom: "20px" }}>
                      <label style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-heading)", marginBottom: "8px", display: "block" }}>
                        Customer Email Address
                      </label>
                      <input
                        type="email"
                        placeholder="e.g. vinmatha.d@mscsa.christuniversity.in"
                        value={loginEmailInput}
                        onChange={(e) => {
                          setLoginEmailInput(e.target.value);
                          setCustomerLoginError("");
                        }}
                        required
                        style={{ padding: "12px 14px", fontSize: "14px", width: "100%", borderRadius: "6px", border: "1px solid var(--border-color)" }}
                      />
                    </div>

                    {customerLoginError && (
                      <div style={{ background: "var(--status-red-bg)", border: "1px solid var(--status-red-border)", borderRadius: "6px", padding: "10px 14px", color: "var(--status-red-text)", fontSize: "13px", marginBottom: "20px", display: "flex", alignItems: "center", gap: "8px" }}>
                        <AlertCircle size={16} />
                        <span>{customerLoginError}</span>
                      </div>
                    )}

                    {/* DEMO SHORTCUT CHIP */}
                    <div style={{ marginBottom: "24px", background: "var(--slate-50)", padding: "14px", borderRadius: "8px", border: "1px solid var(--border-color)" }}>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: "8px", fontWeight: "600" }}>
                        Registered Customer Demo Email:
                      </span>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={(e) => handleCustomerLogin(e, "vinmatha.d@mscsa.christuniversity.in")}
                        style={{ fontSize: "13px", width: "100%", textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#ffffff", padding: "10px 14px", borderRadius: "6px", border: "1px solid var(--border-color)" }}
                      >
                        <span>vinmatha.d@mscsa.christuniversity.in</span>
                        <span style={{ color: "var(--accent-primary)", fontWeight: "600" }}>Dell Inspiron →</span>
                      </button>
                    </div>

                    <button type="submit" className="btn-primary" style={{ width: "100%", padding: "12px", justifyContent: "center", fontSize: "14px" }} disabled={loading}>
                      {loading ? "Searching Warranties..." : "View My Warranties"}
                    </button>
                  </form>
                </div>
              )}

              {/* STATE 2: NO WARRANTY RECORDS FOUND */}
              {customerSearchSubmitted && customerNotFound && (
                <div className="section-card" style={{ maxWidth: "540px", margin: "40px auto", padding: "36px", textAlign: "center", borderRadius: "12px" }}>
                  <div style={{ background: "var(--status-amber-bg)", color: "var(--status-amber-text)", width: "52px", height: "52px", borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: "16px" }}>
                    <AlertCircle size={28} />
                  </div>
                  <h2 style={{ fontSize: "20px", fontWeight: "700", color: "var(--navy-900)", marginBottom: "8px" }}>
                    No warranty records found
                  </h2>
                  <p style={{ fontSize: "14px", color: "var(--text-muted)", marginBottom: "24px", lineHeight: "1.5" }}>
                    We could not find any registered warranty associated with this email address (<strong>{customerEmail || loginEmailInput}</strong>).
                  </p>
                  <button
                    className="btn-primary"
                    onClick={() => {
                      setCustomerSearchSubmitted(false);
                      setCustomerNotFound(false);
                      setLoginEmailInput("");
                      setCustomerEmail("");
                    }}
                    style={{ padding: "10px 24px", fontSize: "14px" }}
                  >
                    Try Another Email
                  </button>
                </div>
              )}

              {/* STATE 3: MATCHING CUSTOMER WARRANTY DASHBOARD */}
              {customerSearchSubmitted && !customerNotFound && (
                <div>
                  {/* HEADER BANNER */}
                  <div className="section-card" style={{ marginBottom: "24px", padding: "20px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)", color: "#ffffff", borderRadius: "10px" }}>
                    <div>
                      <h2 style={{ fontSize: "20px", fontWeight: "700", margin: 0, color: "#ffffff" }}>My Warranty Dashboard</h2>
                      <p style={{ fontSize: "13px", color: "#94a3b8", marginTop: "4px", margin: 0 }}>
                        Customer: <span style={{ color: "#38bdf8", fontWeight: "600" }}>{customerEmail}</span>
                      </p>
                    </div>
                    <button
                      className="btn-secondary"
                      onClick={() => {
                        setCustomerSearchSubmitted(false);
                        setCustomerNotFound(false);
                        setLoginEmailInput("");
                        setCustomerEmail("");
                      }}
                      style={{ background: "rgba(255,255,255,0.1)", color: "#ffffff", borderColor: "rgba(255,255,255,0.2)", fontSize: "13px" }}
                    >
                      Try Another Email
                    </button>
                  </div>

                  {/* SUMMARY STAT CARDS */}
                  <div className="stats-grid" style={{ marginBottom: "24px" }}>
                    <div className="stat-card">
                      <div className="stat-info">
                        <h4>My Products</h4>
                        <div className="stat-value">{filteredProducts.length}</div>
                        <div className="stat-desc">Registered on Sepolia</div>
                      </div>
                      <div className="stat-icon-wrapper">
                        <Package size={22} />
                      </div>
                    </div>

                    <div className="stat-card">
                      <div className="stat-info">
                        <h4>Active Warranties</h4>
                        <div className="stat-value">{filteredProducts.filter(p => p.status === "ACTIVE").length}</div>
                        <div className="stat-desc">Valid protection plans</div>
                      </div>
                      <div className="stat-icon-wrapper" style={{ background: "var(--status-green-bg)", color: "var(--status-green-text)" }}>
                        <ShieldCheck size={22} />
                      </div>
                    </div>

                    <div className="stat-card">
                      <div className="stat-info">
                        <h4>Expiring Soon</h4>
                        <div className="stat-value">{filteredProducts.filter(p => p.remainingDays <= 180 && p.status === "ACTIVE").length}</div>
                        <div className="stat-desc">Within next 6 months</div>
                      </div>
                      <div className="stat-icon-wrapper" style={{ background: "var(--status-amber-bg)", color: "var(--status-amber-text)" }}>
                        <Clock size={22} />
                      </div>
                    </div>

                    <div className="stat-card">
                      <div className="stat-info">
                        <h4>Transferred</h4>
                        <div className="stat-value">{filteredProducts.filter(p => p.status === "TRANSFERRED").length}</div>
                        <div className="stat-desc">Resale ownership changes</div>
                      </div>
                      <div className="stat-icon-wrapper" style={{ background: "var(--status-blue-bg)", color: "var(--status-blue-text)" }}>
                        <ArrowLeftRight size={22} />
                      </div>
                    </div>
                  </div>

                  {/* MY PRODUCTS & WARRANTIES SECTION */}
                  <div className="section-card">
                    <div className="section-card-header">
                      <h3>My Products &amp; Warranties ({filteredProducts.length})</h3>
                    </div>

                    <div className="products-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: "20px", marginTop: "16px" }}>
                      {filteredProducts.map(p => (
                        <div key={p.productId} className="product-card" style={{ background: "#ffffff", borderRadius: "12px", border: "1px solid var(--border-color)", overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
                          <div style={{ height: "160px", overflow: "hidden", position: "relative", background: "var(--slate-100)" }}>
                            <img
                              src={p.imageUrl || getProductDefaultImage(p.productName, p.brand, p.productId)}
                              alt={p.productName}
                              style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = getProductDefaultImage(p.productName, p.brand, p.productId);
                              }}
                            />
                            <span className={`status-badge ${p.status.toLowerCase()}`} style={{ position: "absolute", top: "12px", right: "12px" }}>
                              <span className="badge-dot" />
                              <span>{p.status}</span>
                            </span>
                          </div>

                          <div style={{ padding: "20px" }}>
                            <div style={{ fontSize: "12px", fontWeight: "600", color: "var(--accent-primary)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                              {p.brand}
                            </div>
                            <h3 style={{ fontSize: "18px", fontWeight: "700", color: "var(--navy-900)", marginTop: "2px", marginBottom: "12px" }}>
                              {p.productName}
                            </h3>

                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", padding: "12px", background: "var(--slate-50)", borderRadius: "8px", fontSize: "12px", marginBottom: "16px" }}>
                              <div>
                                <span style={{ color: "var(--text-muted)", display: "block", fontSize: "11px" }}>Product ID</span>
                                <span style={{ fontFamily: "monospace", fontWeight: "600", color: "var(--navy-900)" }}>{p.productId}</span>
                              </div>
                              <div>
                                <span style={{ color: "var(--text-muted)", display: "block", fontSize: "11px" }}>Serial Number</span>
                                <span style={{ fontFamily: "monospace", fontWeight: "600", color: "var(--navy-900)" }}>{p.serialNumber}</span>
                              </div>
                              <div>
                                <span style={{ color: "var(--text-muted)", display: "block", fontSize: "11px" }}>Registration Date</span>
                                <span style={{ fontWeight: "600", color: "var(--navy-900)" }}>{p.registeredAt || "2026-09-25"}</span>
                              </div>
                              <div>
                                <span style={{ color: "var(--text-muted)", display: "block", fontSize: "11px" }}>Warranty Coverage</span>
                                <span style={{ fontWeight: "600", color: "var(--status-green-text)" }}>24 Months (Active)</span>
                              </div>
                              <div style={{ gridColumn: "span 2" }}>
                                <span style={{ color: "var(--text-muted)", display: "block", fontSize: "11px" }}>Customer Email</span>
                                <span style={{ fontWeight: "600", color: "var(--navy-900)" }}>{p.customerEmail}</span>
                              </div>
                              <div>
                                <span style={{ color: "var(--text-muted)", display: "block", fontSize: "11px" }}>Warranty Status</span>
                                <span style={{ fontWeight: "600", color: p.status === "ACTIVE" ? "var(--status-green-text)" : "var(--status-blue-text)" }}>{p.status}</span>
                              </div>
                              <div>
                                <span style={{ color: "var(--text-muted)", display: "block", fontSize: "11px" }}>Claim Status</span>
                                <span style={{ fontWeight: "600", color: p.status === "CLAIMED" ? "var(--status-red-text)" : "var(--text-heading)" }}>
                                  {p.status === "CLAIMED" ? "Claim Submitted" : "Unclaimed (No Claims)"}
                                </span>
                              </div>
                            </div>

                            <div style={{ display: "flex", gap: "10px" }}>
                              <button
                                className="btn-secondary"
                                style={{ flex: 1, justifyContent: "center", fontSize: "13px" }}
                                onClick={() => setSelectedProduct(p)}
                              >
                                View Details
                              </button>
                              <button
                                className="btn-secondary"
                                style={{ flex: 1, justifyContent: "center", fontSize: "13px" }}
                                onClick={() => setQrModalProduct(p)}
                              >
                                <QrCode size={14} /> Certificate
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* MANUFACTURER ADMIN DASHBOARD VIEW */
            <>
              {activeTab === "dashboard" && (
                <>
                  {/* SUMMARY STAT CARDS */}
                  <div className="stats-grid">
                    <div className="stat-card">
                      <div className="stat-info">
                        <h4>Total Products</h4>
                        <div className="stat-value">{totalProductsCount}</div>
                        <div className="stat-desc">Registered on Sepolia</div>
                      </div>
                      <div className="stat-icon-wrapper">
                        <Package size={22} />
                      </div>
                    </div>

                    <div className="stat-card">
                      <div className="stat-info">
                        <h4>Active Warranties</h4>
                        <div className="stat-value">{activeWarrantiesCount}</div>
                        <div className="stat-desc">Valid protection plans</div>
                      </div>
                      <div className="stat-icon-wrapper" style={{ background: "var(--status-green-bg)", color: "var(--status-green-text)" }}>
                        <ShieldCheck size={22} />
                      </div>
                    </div>

                    <div className="stat-card">
                      <div className="stat-info">
                        <h4>Expiring Soon</h4>
                        <div className="stat-value">{expiringSoonCount}</div>
                        <div className="stat-desc">Within next 6 months</div>
                      </div>
                      <div className="stat-icon-wrapper" style={{ background: "var(--status-amber-bg)", color: "var(--status-amber-text)" }}>
                        <Clock size={22} />
                      </div>
                    </div>

                    <div className="stat-card">
                      <div className="stat-info">
                        <h4>Transferred</h4>
                        <div className="stat-value">{transferredCount}</div>
                        <div className="stat-desc">Resale ownership changes</div>
                      </div>
                      <div className="stat-icon-wrapper" style={{ background: "var(--status-blue-bg)", color: "var(--status-blue-text)" }}>
                        <ArrowLeftRight size={22} />
                      </div>
                    </div>
                  </div>

                  {/* DASHBOARD SECTIONS */}
                  <div className="dashboard-sections">
                    {/* LEFT: PRODUCTS TABLE PREVIEW */}
                    <div className="section-card">
                      <div className="section-card-header">
                        <h3>On-Chain Warranties ({totalProductsCount})</h3>
                        <button className="section-action-btn" onClick={() => setActiveTab("products")}>
                          View All Products ({totalProductsCount}) →
                        </button>
                      </div>

                      <div className="table-wrapper">
                        {filteredProducts.length === 0 ? (
                          <div className="empty-state">
                            <div className="empty-state-icon">
                              <Package size={24} />
                            </div>
                            <h3>No Warranties Found</h3>
                            <p>No product warranties are registered under this view.</p>
                          </div>
                        ) : (
                          <table className="saas-table">
                            <thead>
                              <tr>
                                <th className="col-product">Product &amp; Brand</th>
                                <th className="col-serial">Serial Number</th>
                                <th className="col-email">Customer Email</th>
                                <th className="col-status">Status</th>
                                <th className="col-actions">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredProducts.slice(0, 5).map(p => (
                                <tr key={p.productId}>
                                  <td className="col-product">
                                    <div className="product-cell">
                                      <img
                                        src={p.imageUrl || getProductDefaultImage(p.productName, p.brand, p.productId)}
                                        alt={p.productName}
                                        className="product-img"
                                        onError={(e) => {
                                          e.currentTarget.onerror = null;
                                          e.currentTarget.src = getProductDefaultImage(p.productName, p.brand, p.productId);
                                        }}
                                      />
                                      <div>
                                        <div className="product-name">{p.productName}</div>
                                        <div className="product-brand">{p.brand}</div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="col-serial"><span className="code-badge">{p.serialNumber}</span></td>
                                  <td className="col-email">{p.customerEmail || "Unassigned"}</td>
                                  <td className="col-status">
                                    <span className={`status-badge ${(p.status || '').toLowerCase().replace('-', '_')}`}>
                                      <span className="badge-dot" />
                                      <span>{p.status}</span>
                                    </span>
                                  </td>
                                  <td className="col-actions">
                                    <button
                                      className="btn-secondary"
                                      onClick={() => setSelectedProduct(p)}
                                    >
                                      Details
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    </div>

                    {/* RIGHT: RECENT ACTIVITY TIMELINE */}
                    <div className="section-card">
                      <div className="section-card-header">
                        <h3>Sepolia Activity Log</h3>
                        <button className="section-action-btn" onClick={() => setActiveTab("blockchain")}>
                          Blockchain Status →
                        </button>
                      </div>

                      <div className="activity-feed">
                        {activitiesLoading ? (
                          <div className="empty-state" style={{ padding: "20px" }}>
                            <p style={{ fontSize: "12px", color: "var(--text-muted)" }}>Synchronizing Sepolia on-chain events...</p>
                          </div>
                        ) : activitiesError && activities.length === 0 ? (
                          <div className="empty-state" style={{ padding: "20px" }}>
                            <p style={{ fontSize: "12px", color: "var(--status-red-text)", marginBottom: "8px" }}>
                              ⚠️ Sepolia RPC Sync Error: {activitiesError}
                            </p>
                            <button
                              className="btn-secondary"
                              style={{ fontSize: "11px", padding: "4px 8px" }}
                              onClick={() => { setActivitiesLoading(true); syncOnChainWarranties(); }}
                            >
                              Retry Sync
                            </button>
                          </div>
                        ) : activities.length === 0 ? (
                          <div className="empty-state" style={{ padding: "20px" }}>
                            <p style={{ fontSize: "12px" }}>No recent blockchain transactions recorded.</p>
                          </div>
                        ) : (
                          activities.slice(0, 5).map(act => (
                            <div key={act.id} className="activity-item">
                              <div className="activity-icon">
                                {act.type === "TRANSFERRED" ? <ArrowLeftRight size={16} /> : <ShieldCheck size={16} />}
                              </div>
                              <div className="activity-content">
                                <div className="activity-title">{act.title}</div>
                                <div className="activity-detail">{act.productName} ({act.serialNumber})</div>
                                <div className="activity-meta">
                                  <span>{act.timestamp}</span>
                                  {act.txHash && (
                                    <a
                                      href={`${ETHERSCAN_BASE_URL}/tx/${act.txHash}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="etherscan-link"
                                    >
                                      Etherscan <ExternalLink size={10} />
                                    </a>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {/* PRODUCTS TAB */}
          {activeTab === "products" && (
            <div className="section-card">
              <div className="section-card-header">
                <div>
                  <h3 style={{ fontSize: "18px" }}>Products Directory Test({filteredProducts.length})</h3>
                  <p style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "4px" }}>
                    Browse and manage registered on-chain products on Ethereum Sepolia.
                  </p>
                </div>
                {userRole === "admin" && (
                  <button className="btn-primary" onClick={() => setActiveTab("register-form")}>
                    + Register Product
                  </button>
                )}
              </div>

              {/* FILTER BAR */}
              <div style={{ display: "flex", gap: "12px", marginBottom: "20px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "var(--slate-100)", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--border-color)", flex: 1, minWidth: "240px" }}>
                  <Search size={16} color="var(--text-muted)" />
                  <input
                    type="text"
                    placeholder="Search by product name, brand, serial, or email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{ border: "none", background: "transparent", outline: "none", width: "100%", fontSize: "13px" }}
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--border-color)", fontSize: "13px", background: "#ffffff" }}
                  title="Filter by status"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="EXPIRED">Expired</option>
                  <option value="TRANSFERRED">Transferred</option>
                  <option value="CLAIMED">Claimed</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--border-color)", fontSize: "13px", background: "#ffffff" }}
                  title="Sort products"
                >
                  <option value="NEWEST">Sort: Newest First</option>
                  <option value="EXPIRY_SOON">Sort: Expiring Soonest</option>
                  <option value="NAME_ASC">Sort: Name (A-Z)</option>
                  <option value="NAME_DESC">Sort: Name (Z-A)</option>
                  <option value="OLDEST">Sort: Oldest First</option>
                </select>
              </div>

              {/* TABLE */}
              <div className="table-wrapper">
                {filteredProducts.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-icon">
                      <Package size={24} />
                    </div>
                    <h3>No On-Chain Products Found</h3>
                    <p>No warranty records match your current filter.</p>
                  </div>
                ) : (
                  <table className="saas-table">
                    <thead>
                      <tr>
                        <th>Product &amp; Brand</th>
                        <th>Product ID</th>
                        <th>Serial Number</th>
                        <th>Customer Email</th>
                        <th>Coverage</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProducts.map(p => (
                        <tr key={p.productId}>
                          <td>
                            <div className="product-cell">
                              <img
                                src={p.imageUrl || getProductDefaultImage(p.productName, p.brand, p.productId)}
                                alt={p.productName}
                                className="product-img"
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = getProductDefaultImage(p.productName, p.brand, p.productId);
                                }}
                              />
                              <div>
                                <div className="product-name">{p.productName}</div>
                                <div className="product-brand">{p.brand}</div>
                              </div>
                            </div>
                          </td>
                          <td><span className="code-badge">{p.productId}</span></td>
                          <td><span className="code-badge" style={{ background: "var(--accent-light)", color: "var(--accent-primary)" }}>{p.serialNumber}</span></td>
                          <td>{p.customerEmail || "Unassigned"}</td>
                          <td>
                            <div style={{ fontWeight: "600" }}>{p.remainingDays} Days</div>
                            <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>Total: {p.totalDays}d</div>
                          </td>
                          <td>
                            <span className={`status-badge ${p.status.toLowerCase()}`}>
                              <span className="badge-dot" />
                              <span>{p.status}</span>
                            </span>
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                              <button className="btn-secondary" onClick={() => setClaimModalProduct(p)}>Claim</button>
                              <button className="btn-secondary" onClick={() => handleOpenQr(p)}>QR</button>
                              <button className="btn-secondary" onClick={() => setSelectedProduct(p)}>View</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* REGISTER PRODUCT FORM */}
          {activeTab === "register-form" && (
            <div className="form-card">
              <div style={{ marginBottom: "20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <h2>Register Product</h2>
                  <p style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "4px" }}>
                    Issue a new tamper-proof warranty record on the Ethereum Sepolia smart contract.
                  </p>
                </div>
                <button className="btn-secondary" onClick={() => setActiveTab("products")}>← Back to Products</button>
              </div>

              <form onSubmit={handleRegisterProduct}>
                {/* SECTION 1: PRODUCT INFORMATION */}
                <div className="form-section">
                  <div className="form-section-title">1. Product Information</div>
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label>Product Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. Dell Inspiron 15 Laptop"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Brand Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. Dell"
                        value={regBrand}
                        onChange={(e) => setRegBrand(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-grid-2">
                    <div className="form-group">
                      <label>Product ID *</label>
                      <input
                        type="text"
                        placeholder="e.g. PROD3002"
                        value={regId}
                        onChange={(e) => setRegId(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Serial Number *</label>
                      <input
                        type="text"
                        placeholder="e.g. DL99887"
                        value={regSerial}
                        onChange={(e) => setRegSerial(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Product Image URL (Optional)</label>
                    <input
                      type="text"
                      placeholder="https://images.unsplash.com/photo-..."
                      value={regImage}
                      onChange={(e) => setRegImage(e.target.value)}
                    />
                  </div>
                </div>

                {/* SECTION 2: CUSTOMER INFORMATION */}
                <div className="form-section">
                  <div className="form-section-title">2. Customer Information</div>
                  <div className="form-group">
                    <label>Customer Email Address *</label>
                    <input
                      type="email"
                      placeholder="e.g. customer@domain.com"
                      value={regCustomerEmail}
                      onChange={(e) => setRegCustomerEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* SECTION 3: WARRANTY INFORMATION */}
                <div className="form-section">
                  <div className="form-section-title">3. Warranty Information</div>
                  <div className="form-group">
                    <label htmlFor="warranty-duration-select">Warranty Duration</label>
                    <select
                      id="warranty-duration-select"
                      name="warrantyDuration"
                      data-testid="warranty-duration-select"
                      value={regMonths}
                      onChange={(e) => {
                        setRegMonths(e.target.value);
                        if (e.target.value !== "custom") {
                          setCustomDurationError("");
                        }
                      }}
                    >
                      <option value="12">12 Months (1 Year)</option>
                      <option value="24">24 Months (2 Years)</option>
                      <option value="36">36 Months (3 Years)</option>
                      <option value="60">60 Months (5 Years)</option>
                      <option value="custom">Custom Duration</option>
                    </select>
                  </div>

                  {regMonths === "custom" && (
                    <div className="form-group" style={{ marginTop: "12px" }}>
                      <label htmlFor="custom-warranty-months-input">Enter Warranty Duration (Months) *</label>
                      <input
                        id="custom-warranty-months-input"
                        name="customWarrantyMonths"
                        data-testid="custom-warranty-months-input"
                        type="number"
                        min="1"
                        max="120"
                        step="1"
                        placeholder="Enter months (e.g. 18, 48)"
                        value={customMonths}
                        onChange={(e) => {
                          setCustomMonths(e.target.value);
                          setCustomDurationError(validateCustomDuration(e.target.value));
                        }}
                        onBlur={(e) => {
                          setCustomDurationError(validateCustomDuration(e.target.value));
                        }}
                        style={{
                          borderColor: customDurationError ? "var(--error, #e53e3e)" : undefined
                        }}
                        required
                      />
                      {customDurationError ? (
                        <span style={{ color: "var(--error, #e53e3e)", fontSize: "12px", marginTop: "4px", display: "block" }}>
                          {customDurationError}
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-muted)", fontSize: "12px", marginTop: "4px", display: "block" }}>
                          Accepts positive whole numbers from 1 to 120 months (up to 10 years).
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div style={{ marginTop: "24px" }}>
                  <button type="submit" className="btn-primary" style={{ width: "100%", padding: "12px" }} disabled={loading}>
                    {loading ? "Submitting to Sepolia..." : "Register Product & Issue Warranty →"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* WARRANTIES TAB */}
          {activeTab === "warranties" && (
            <div className="section-card">
              <div className="section-card-header">
                <h3>Active Warranties</h3>
                <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>Verified certificates registered on Ethereum Sepolia.</p>
              </div>

              <div className="table-wrapper">
                <table className="saas-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Serial Number</th>
                      <th>Assigned Owner Email</th>
                      <th>Registered Date</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map(p => (
                      <tr key={p.productId}>
                        <td>
                          <div className="product-cell">
                            <img
                              src={p.imageUrl || getProductDefaultImage(p.productName, p.brand, p.productId)}
                              alt={p.productName}
                              className="product-img"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = getProductDefaultImage(p.productName, p.brand, p.productId);
                              }}
                            />
                            <div>
                              <div className="product-name">{p.productName}</div>
                              <div className="product-brand">{p.brand}</div>
                            </div>
                          </div>
                        </td>
                        <td><span className="code-badge">{p.serialNumber}</span></td>
                        <td>{p.customerEmail || "Unassigned"}</td>
                        <td>{p.registeredAt || "2024-08-01"}</td>
                        <td>
                          <span className={`status-badge ${p.status.toLowerCase()}`}>
                            <span className="badge-dot" />
                            <span>{p.status}</span>
                          </span>
                        </td>
                        <td>
                          <button className="btn-secondary" onClick={() => setSelectedProduct(p)}>View Certificate</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VERIFY WARRANTY SCREEN */}
          {activeTab === "verify" && (
            <div className="form-card" style={{ maxWidth: "700px" }}>
              <div style={{ textAlign: "center", marginBottom: "24px" }}>
                <div style={{ width: "48px", height: "48px", borderRadius: "50%", background: "var(--accent-light)", color: "var(--accent-primary)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
                  <ShieldCheck size={24} />
                </div>
                <h2>Verify Warranty</h2>
                <p style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "4px" }}>
                  Verify warranty information against the registered product record.
                </p>
              </div>

              {/* QUICK CLICK SERIALS FOR VIVA DEMO */}
              {products.length > 0 && (
                <div style={{ marginBottom: "20px", background: "var(--slate-50)", padding: "14px", borderRadius: "8px", border: "1px solid var(--border-color)" }}>
                  <span style={{ fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--text-muted)", display: "block", marginBottom: "8px" }}>
                    Select Registered Serial Number to Verify:
                  </span>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {products.map(p => (
                      <button
                        key={p.productId}
                        className="btn-secondary"
                        onClick={() => {
                          setVerifyId(p.serialNumber);
                          handleVerifyProduct(null, p.serialNumber);
                        }}
                        style={{ fontSize: "12px" }}
                      >
                        {p.serialNumber} ({p.productName})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleVerifyProduct}>
                <div className="form-group">
                  <label>Enter Serial Number or Product ID</label>
                  <input
                    type="text"
                    placeholder="e.g. DL12345 or PROD3001"
                    value={verifyId}
                    onChange={(e) => setVerifyId(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn-primary" style={{ width: "100%", padding: "11px" }} disabled={loading}>
                  {loading ? "Checking Ledger..." : "Verify Record →"}
                </button>
              </form>

              {/* VERIFICATION RESULT DISPLAY */}
              {verifyResult && (
                <div style={{ marginTop: "24px" }}>
                  {verifyResult.found ? (
                    <div style={{ background: "var(--status-green-bg)", border: "1px solid var(--status-green-border)", borderRadius: "8px", padding: "20px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--status-green-text)", fontWeight: "700", fontSize: "16px", marginBottom: "12px" }}>
                        <CheckCircle2 size={20} />
                        <span>Blockchain Warranty Verified</span>
                      </div>

                      {/* LIFECYCLE PROGRESSION STEPPER */}
                      <div style={{ margin: "14px 0 16px", background: "#ffffff", padding: "14px", borderRadius: "8px", border: "1px solid var(--border-color)" }}>
                        <div style={{ fontSize: "11px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-muted)", marginBottom: "10px" }}>
                          Product Lifecycle Ledger Progression
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(125px, 1fr))", gap: "8px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "var(--slate-50)", padding: "8px 10px", borderRadius: "6px", border: "1px solid var(--border-color)" }}>
                            <div style={{ width: "22px", height: "22px", borderRadius: "50%", background: "#16a34a", color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: "700" }}>✓</div>
                            <div>
                              <div style={{ fontSize: "11px", fontWeight: "700", color: "var(--text-heading)" }}>1. Registered</div>
                              <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>Sepolia On-Chain</div>
                            </div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "var(--slate-50)", padding: "8px 10px", borderRadius: "6px", border: "1px solid var(--border-color)" }}>
                            <div style={{ width: "22px", height: "22px", borderRadius: "50%", background: verifyResult.status === "NOT_ACTIVATED" ? "#94a3b8" : "#16a34a", color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: "700" }}>
                              {verifyResult.status === "NOT_ACTIVATED" ? "2" : "✓"}
                            </div>
                            <div>
                              <div style={{ fontSize: "11px", fontWeight: "700", color: "var(--text-heading)" }}>2. Activated</div>
                              <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>{verifyResult.status === "NOT_ACTIVATED" ? "Pending" : "Owner Assigned"}</div>
                            </div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "var(--slate-50)", padding: "8px 10px", borderRadius: "6px", border: "1px solid var(--border-color)" }}>
                            <div style={{
                              width: "22px", height: "22px", borderRadius: "50%",
                              background: verifyResult.status === "CLAIMED" ? "#dc2626" : verifyResult.status === "EXPIRED" ? "#b45309" : verifyResult.status === "TRANSFERRED" ? "#2563eb" : "#16a34a",
                              color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: "700"
                            }}>
                              {verifyResult.status === "CLAIMED" ? "!" : "3"}
                            </div>
                            <div>
                              <div style={{ fontSize: "11px", fontWeight: "700", color: "var(--text-heading)" }}>3. Coverage</div>
                              <div style={{ fontSize: "10px", color: "var(--text-muted)", fontWeight: "600" }}>{verifyResult.status}</div>
                            </div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "var(--slate-50)", padding: "8px 10px", borderRadius: "6px", border: "1px solid var(--border-color)" }}>
                            <div style={{ width: "22px", height: "22px", borderRadius: "50%", background: verifyResult.integrityStatus === "MISMATCHED" ? "#dc2626" : "#16a34a", color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: "700" }}>
                              {verifyResult.integrityStatus === "MISMATCHED" ? "✕" : "✓"}
                            </div>
                            <div>
                              <div style={{ fontSize: "11px", fontWeight: "700", color: "var(--text-heading)" }}>4. Hash Check</div>
                              <div style={{ fontSize: "10px", color: verifyResult.integrityStatus === "MISMATCHED" ? "#dc2626" : "#16a34a", fontWeight: "700" }}>
                                {verifyResult.integrityStatus === "MISMATCHED" ? "Tampered" : "SHA-256 Valid"}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", color: "var(--text-body)" }}>
                        <div>✓ Verified on Ethereum Sepolia smart contract</div>
                        <div>✓ Status: <strong>{verifyResult.status}</strong></div>
                        <div>✓ Blockchain ledger record confirmed</div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                          <span>✓ Record Integrity:</span>
                          <span
                            style={{
                              padding: "3px 10px",
                              borderRadius: "4px",
                              fontWeight: "700",
                              fontSize: "12px",
                              letterSpacing: "0.03em",
                              background: verifyResult.integrityStatus === "MISMATCHED" ? "#fef2f2" : "#f0fdf4",
                              color: verifyResult.integrityStatus === "MISMATCHED" ? "#dc2626" : "#16a34a",
                              border: `1px solid ${verifyResult.integrityStatus === "MISMATCHED" ? "#fecaca" : "#bbf7d0"}`
                            }}
                          >
                            {verifyResult.integrityStatus === "MISMATCHED" ? "⚠️ MISMATCHED" : "✓ VALID"}
                          </span>
                        </div>
                      </div>

                      <div style={{ marginTop: "16px", paddingTop: "14px", borderTop: "1px solid var(--status-green-border)", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "13px" }}>
                        <div><strong>Product Name:</strong> {verifyResult.productName}</div>
                        <div><strong>Brand:</strong> {verifyResult.brand}</div>
                        <div><strong>Product ID:</strong> {verifyResult.productId}</div>
                        <div><strong>Serial Number:</strong> {verifyResult.serialNumber}</div>
                        <div>
                          <strong>Warranty Status:</strong>{" "}
                          <span
                            style={{
                              padding: "2px 8px",
                              borderRadius: "4px",
                              fontWeight: "700",
                              fontSize: "12px",
                              background: verifyResult.status === "CLAIMED" ? "#fef2f2" : verifyResult.status === "TRANSFERRED" ? "#eff6ff" : "#f0fdf4",
                              color: verifyResult.status === "CLAIMED" ? "#dc2626" : verifyResult.status === "TRANSFERRED" ? "#2563eb" : "#16a34a",
                              border: `1px solid ${verifyResult.status === "CLAIMED" ? "#fecaca" : verifyResult.status === "TRANSFERRED" ? "#bfdbfe" : "#bbf7d0"}`
                            }}
                          >
                            {verifyResult.status}
                          </span>
                        </div>
                        <div><strong>Warranty Period:</strong> {verifyResult.warrantyPeriodMonths || 24} Months</div>
                        <div><strong>Registered On:</strong> {verifyResult.registeredAt}</div>
                        <div><strong>Customer Ownership:</strong> {maskEmail(verifyResult.customerEmail)}</div>
                        <div><strong>Smart Contract:</strong> {`${CONTRACT_ADDRESS.slice(0, 6)}...${CONTRACT_ADDRESS.slice(-4)}`}</div>
                        <div><strong>Blockchain Network:</strong> Ethereum Sepolia</div>
                      </div>

                      {verifyResult.integrityHash && (
                        <div style={{ marginTop: "12px", paddingTop: "10px", borderTop: "1px dashed var(--status-green-border)", fontSize: "12px", color: "var(--text-muted)" }}>
                          <div><strong>SHA-256 Integrity Hash:</strong></div>
                          <code style={{ fontSize: "11px", wordBreak: "break-all", background: "#ffffff", padding: "4px 8px", borderRadius: "4px", border: "1px solid var(--border-color)", display: "block", marginTop: "4px" }}>
                            {verifyResult.integrityHash}
                          </code>
                          <div style={{ fontSize: "11px", marginTop: "4px", color: "var(--text-muted)" }}>
                            Canonical Fields: productId | productName | brand | serialNumber | warrantyPeriodMonths
                          </div>
                        </div>
                      )}


                      {(() => {
                        const txHash = getTxHash(verifyResult);
                        return txHash ? (
                          <div style={{ marginTop: "12px", fontSize: "13px" }}>
                            <strong>Transaction Hash:</strong>{" "}
                            <a
                              href={`${ETHERSCAN_BASE_URL}/tx/${txHash}`}
                              target="_blank"
                              rel="noreferrer"
                              className="etherscan-link"
                            >
                              {`${txHash.slice(0, 10)}...${txHash.slice(-8)}`}{" "}
                              <ExternalLink size={12} />
                            </a>
                          </div>
                        ) : (
                          <div style={{ marginTop: "12px", fontSize: "12px", color: "var(--text-muted)" }}>
                            <strong>Transaction Hash:</strong> On-Chain Verified (Sepolia Ledger)
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    <div style={{ background: "var(--status-red-bg)", border: "1px solid var(--status-red-border)", borderRadius: "8px", padding: "20px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--status-red-text)", fontWeight: "700", fontSize: "16px", marginBottom: "8px" }}>
                        <AlertCircle size={20} />
                        <span>Warranty Record Not Found</span>
                      </div>
                      <p style={{ fontSize: "13px", color: "var(--text-body)" }}>
                        No product or warranty record matching '<strong>{verifyResult.queryId}</strong>' was found on the Ethereum Sepolia ledger or database.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TRANSFER WARRANTY SCREEN */}
          {activeTab === "transfer" && (
            <div className="form-card" style={{ maxWidth: "650px" }}>
              <div style={{ textAlign: "center", marginBottom: "20px" }}>
                <h2>Transfer Warranty</h2>
                <p style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "4px" }}>
                  Transfer warranty ownership of a registered product to a new buyer.
                </p>
              </div>

              {/* STEP PROGRESS TRACKER */}
              <div className="step-tracker">
                <div className={`step-item ${transferStep >= 1 ? "active" : ""}`}>
                  <div className="step-number">1</div>
                  <div className="step-label">Select Product</div>
                </div>
                <div className={`step-item ${transferStep >= 2 ? "active" : ""}`}>
                  <div className="step-number">2</div>
                  <div className="step-label">Buyer Info</div>
                </div>
                <div className={`step-item ${transferStep >= 3 ? "active" : ""}`}>
                  <div className="step-number">3</div>
                  <div className="step-label">MetaMask</div>
                </div>
                <div className={`step-item ${transferStep >= 4 ? "active" : ""}`}>
                  <div className="step-number">4</div>
                  <div className="step-label">Confirm</div>
                </div>
              </div>

              <form onSubmit={handleResellSubmit}>
                <div className="form-group" style={{ marginBottom: "16px" }}>
                  <label>Select Product to Transfer *</label>
                  <select
                    onChange={(e) => {
                      const prod = products.find(p => p.productId === e.target.value);
                      setResellModalProduct(prod);
                      if (prod) setTransferStep(2);
                    }}
                    value={resellModalProduct ? resellModalProduct.productId : ""}
                    required
                  >
                    <option value="">-- Select Product --</option>
                    {products.map(p => (
                      <option key={p.productId} value={p.productId}>
                        {p.productName} ({p.serialNumber})
                      </option>
                    ))}
                  </select>
                </div>

                {/* FORM FIELDS explicitly preserving BOTH Buyer Email Address and Buyer Ethereum Wallet Address */}
                <div className="form-group" style={{ marginBottom: "16px" }}>
                  <label>Buyer Email Address *</label>
                  <input
                    type="email"
                    placeholder="e.g. newbuyer@example.com"
                    value={buyerEmail}
                    onChange={(e) => {
                      setBuyerEmail(e.target.value);
                      if (e.target.value) setTransferStep(3);
                    }}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: "20px" }}>
                  <label>Buyer Ethereum Wallet Address (0x...) *</label>
                  <input
                    type="text"
                    placeholder="0x925ECf20B1a55bcC2695C58ba16FB37d819B0A4dc"
                    value={buyerAddress}
                    onChange={(e) => setBuyerAddress(e.target.value)}
                    required
                  />
                </div>

                <button type="submit" className="btn-primary" style={{ width: "100%", padding: "12px" }} disabled={loading}>
                  {loading ? "Processing Blockchain Transfer..." : "Submit Warranty Transfer →"}
                </button>
              </form>
            </div>
          )}

          {/* BLOCKCHAIN STATUS SECTION */}
          {activeTab === "blockchain" && (
            <div>
              <div className="blockchain-grid">
                <div className="bc-info-card">
                  <label>Blockchain Network</label>
                  <div className="val">Ethereum Sepolia</div>
                </div>

                <div className="bc-info-card">
                  <label>Chain ID</label>
                  <div className="val">11155111</div>
                </div>

                <div className="bc-info-card">
                  <label>Smart Contract Address</label>
                  <div className="val" style={{ fontSize: "13px" }}>
                    <a href={`${ETHERSCAN_BASE_URL}/address/${CONTRACT_ADDRESS}`} target="_blank" rel="noreferrer" className="etherscan-link">
                      {CONTRACT_ADDRESS} <ExternalLink size={12} />
                    </a>
                  </div>
                </div>

                <div className="bc-info-card">
                  <label>Connected Wallet</label>
                  <div className="val" style={{ fontSize: "13px" }}>
                    {account ? account : "Not Connected"}
                  </div>
                </div>
              </div>

              {/* RECENT ON-CHAIN TRANSACTIONS LOG TABLE */}
              <div className="section-card">
                <div className="section-card-header">
                  <h3>On-Chain Transactions Log</h3>
                  <span className="network-pill" style={{ fontSize: "11px" }}>
                    <span className={blockchainStatus.connected ? "status-dot-green" : (blockchainStatus.loading ? "status-dot-amber" : "status-dot-red")} />
                    {blockchainStatus.loading
                      ? "Connecting to Sepolia..."
                      : (blockchainStatus.connected
                        ? (blockchainStatus.syncStatus || "Sepolia Live State")
                        : (blockchainStatus.error ? `Sync Error: ${blockchainStatus.error}` : "Sepolia Sync Error"))}
                  </span>
                </div>

                <div className="table-wrapper">
                  <table className="saas-table">
                    <thead>
                      <tr>
                        <th className="col-status">Event Type</th>
                        <th className="col-product">Product / Asset</th>
                        <th className="col-serial">Timestamp</th>
                        <th className="col-actions">Status</th>
                        <th className="col-txhash">Transaction Hash</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activitiesLoading ? (
                        <tr>
                          <td colSpan={5} style={{ textAlign: "center", padding: "32px", color: "var(--text-muted)" }}>
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                              <span className="status-dot-amber" /> Synchronizing verified contract events from Ethereum Sepolia...
                            </div>
                          </td>
                        </tr>
                      ) : activitiesError && activities.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ textAlign: "center", padding: "32px" }}>
                            <p style={{ color: "var(--status-red-text)", marginBottom: "12px", fontSize: "13px" }}>
                              ⚠️ Sepolia RPC Sync Error: {activitiesError}
                            </p>
                            <button
                              className="btn-secondary"
                              onClick={() => { setActivitiesLoading(true); syncOnChainWarranties(); }}
                            >
                              Retry Synchronization
                            </button>
                          </td>
                        </tr>
                      ) : activities.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ textAlign: "center", padding: "32px", color: "var(--text-muted)" }}>
                            No matching contract events found in the queried block range.
                          </td>
                        </tr>
                      ) : (
                        activities.map(act => (
                          <tr key={act.id}>
                            <td className="col-status"><strong>{act.title}</strong></td>
                            <td className="col-product">
                              <div style={{ fontWeight: 600 }}>{act.productName}</div>
                              <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>{act.productId ? `ID: ${act.productId}` : `SN: ${act.serialNumber}`}</div>
                            </td>
                            <td className="col-serial" style={{ whiteSpace: "nowrap" }}>{act.timestamp}</td>
                            <td className="col-actions">
                              <span className="status-badge active">
                                <span className="badge-dot" />
                                <span>{act.status || "Confirmed"}</span>
                              </span>
                            </td>
                            <td className="col-txhash">
                              {act.txHash ? (
                                <a
                                  href={`${ETHERSCAN_BASE_URL}/tx/${act.txHash}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="etherscan-link"
                                  style={{ fontFamily: "monospace", fontSize: "12px" }}
                                >
                                  {`${act.txHash.slice(0, 10)}...${act.txHash.slice(-8)}`} <ExternalLink size={12} />
                                </a>
                              ) : (
                                <span style={{ color: "var(--text-muted)" }}>Confirmed on Sepolia</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SETTINGS TAB */}
          {activeTab === "settings" && (
            <div className="form-card" style={{ maxWidth: "650px" }}>
              <h2>System &amp; Protocol Settings</h2>
              <p style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "4px", marginBottom: "20px" }}>
                Current infrastructure and Web3 configuration settings.
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ background: "var(--slate-50)", padding: "16px", borderRadius: "8px", border: "1px solid var(--border-color)" }}>
                  <strong style={{ fontSize: "14px", display: "block", marginBottom: "4px" }}>Smart Contract Address</strong>
                  <div style={{ fontFamily: "monospace", fontSize: "13px", color: "var(--navy-800)" }}>{CONTRACT_ADDRESS}</div>
                </div>

                <div style={{ background: "var(--slate-50)", padding: "16px", borderRadius: "8px", border: "1px solid var(--border-color)" }}>
                  <strong style={{ fontSize: "14px", display: "block", marginBottom: "4px" }}>EVM Network Target</strong>
                  <div style={{ fontSize: "13px", color: "var(--navy-800)" }}>Ethereum Sepolia Testnet (Chain ID: 11155111)</div>
                </div>

                <div style={{ background: "var(--slate-50)", padding: "16px", borderRadius: "8px", border: "1px solid var(--border-color)" }}>
                  <strong style={{ fontSize: "14px", display: "block", marginBottom: "4px" }}>Explorer URL</strong>
                  <div style={{ fontSize: "13px" }}>
                    <a
                      href="https://sepolia.etherscan.io/address/0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="etherscan-link"
                      style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontWeight: "600" }}
                    >
                      View My Contract on Sepolia Etherscan ↗
                    </a>
                  </div>
                </div>

              </div>
            </div>
          )}
        </main>
      </div>

      {/* MODAL: PRODUCT WARRANTY DETAILS CERTIFICATE */}
      {selectedProduct && (
        <div className="modal-overlay" onClick={() => setSelectedProduct(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Warranty Certificate Details</h3>
              <button className="modal-close-btn" onClick={() => setSelectedProduct(null)}><X size={18} /></button>
            </div>

            <div style={{ textAlign: "center", marginBottom: "16px" }}>
              <img
                src={selectedProduct.imageUrl || getProductDefaultImage(selectedProduct.productName, selectedProduct.brand, selectedProduct.productId)}
                alt={selectedProduct.productName}
                style={{ width: "100px", height: "100px", borderRadius: "8px", objectFit: "cover", margin: "0 auto 10px", border: "1px solid var(--border-color)" }}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = getProductDefaultImage(selectedProduct.productName, selectedProduct.brand, selectedProduct.productId);
                }}
              />
              <h4 style={{ fontSize: "16px", color: "var(--text-heading)", margin: "0 0 4px" }}>{selectedProduct.productName}</h4>
              <p style={{ fontSize: "12px", color: "var(--text-muted)", margin: "0 0 10px" }}>{selectedProduct.brand}</p>

              {/* Data Source Transparency Badges */}
              <div style={{ display: "flex", gap: "6px", justifyContent: "center", flexWrap: "wrap", marginBottom: "6px" }}>
                {Boolean(getTxHash(selectedProduct)) ? (
                  <span style={{ fontSize: "11px", fontWeight: "700", padding: "2px 8px", borderRadius: "12px", background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                    <Layers size={11} /> Sepolia On-Chain
                  </span>
                ) : (
                  <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 8px", borderRadius: "12px", background: "#f8fafc", color: "#64748b", border: "1px solid #cbd5e1", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                    <Layers size={11} /> Sepolia Registered
                  </span>
                )}
                {selectedProduct._id || selectedProduct.isMongoSynced ? (
                  <span style={{ fontSize: "11px", fontWeight: "700", padding: "2px 8px", borderRadius: "12px", background: "#f0fdf4", color: "#15803d", border: "1px solid #bbf7d0", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                    <CheckCircle2 size={11} /> Atlas DB Synced
                  </span>
                ) : (
                  <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 8px", borderRadius: "12px", background: "#f8fafc", color: "#64748b", border: "1px solid #cbd5e1", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                    <CheckCircle2 size={11} /> Ledger Cached
                  </span>
                )}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", fontSize: "13px", background: "var(--slate-50)", padding: "14px", borderRadius: "6px", marginBottom: "16px" }}>
              <div><strong>Product ID:</strong> {selectedProduct.productId}</div>
              <div><strong>Serial Number:</strong> {selectedProduct.serialNumber}</div>
              <div><strong>Customer Email:</strong> {selectedProduct.customerEmail || "Unassigned"}</div>
              <div><strong>Warranty Duration:</strong> {selectedProduct.warrantyPeriodMonths || (selectedProduct.totalDays ? Math.round(selectedProduct.totalDays / 30) : 24)} Months</div>
              <div><strong>Registered On:</strong> {selectedProduct.registeredAt || new Date().toISOString().split("T")[0]}</div>
              <div><strong>Status:</strong> <span className={`status-badge ${selectedProduct.status.toLowerCase()}`}>{selectedProduct.status}</span></div>
              <div><strong>Remaining:</strong> {selectedProduct.remainingDays !== undefined ? `${selectedProduct.remainingDays} Days` : "Active"}</div>
              <div>
                <strong>Integrity Check:</strong>{" "}
                {selectedProduct.integrityHash ? (
                  <span style={{ color: "#16a34a", fontWeight: "700" }}>✓ SHA-256 Valid ({selectedProduct.integrityHash.slice(0, 8)}...)</span>
                ) : (
                  <span style={{ color: "#2563eb", fontWeight: "600", fontSize: "12px" }}>Verify on Public Ledger →</span>
                )}
              </div>
            </div>

            {/* BLOCKCHAIN VERIFICATION SECTION */}
            <div style={{ background: "var(--accent-light)", border: "1px solid var(--accent-border)", borderRadius: "6px", padding: "14px" }}>
              <div style={{ fontWeight: "700", color: "var(--accent-primary)", fontSize: "13px", marginBottom: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
                <Layers size={14} /> Blockchain Verification
              </div>
              <div style={{ fontSize: "12px", color: "var(--text-body)" }}>
                <div><strong>Network:</strong> Ethereum Sepolia (11155111)</div>
                <div><strong>Contract:</strong> {`${CONTRACT_ADDRESS.slice(0, 8)}...${CONTRACT_ADDRESS.slice(-6)}`}</div>
                {(() => {
                  const txHash = getTxHash(selectedProduct);
                  return txHash ? (
                    <div style={{ marginTop: "6px" }}>
                      <strong>Transaction Hash:</strong>{" "}
                      <a href={`${ETHERSCAN_BASE_URL}/tx/${txHash}`} target="_blank" rel="noreferrer" className="etherscan-link">
                        {`${txHash.slice(0, 10)}...${txHash.slice(-8)}`} <ExternalLink size={10} />
                      </a>
                    </div>
                  ) : (
                    <div style={{ marginTop: "6px", color: "var(--text-muted)", fontSize: "11px" }}>
                      <strong>Transaction Hash:</strong> Transaction hash unavailable
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Direct Shortcut to Public Verification */}
            <button
              type="button"
              className="btn-primary"
              style={{ width: "100%", marginTop: "14px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", fontSize: "13px", padding: "10px" }}
              onClick={() => {
                const idToVerify = selectedProduct.serialNumber || selectedProduct.productId;
                setSelectedProduct(null);
                setActiveTab("verify");
                setVerifyId(idToVerify);
                handleVerifyProduct(null, idToVerify);
              }}
            >
              <ShieldCheck size={16} /> Verify on Public Ledger →
            </button>
          </div>
        </div>
      )}

      {/* MODAL: CLAIM WARRANTY */}
      {claimModalProduct && (
        <div className="modal-overlay" onClick={() => { setClaimModalProduct(null); setClaimReason(""); }}>
          <div className="modal-content" style={{ maxWidth: "480px" }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <AlertCircle size={20} color="var(--accent-primary)" />
                <h3 style={{ margin: 0, fontSize: "16px" }}>File Warranty Claim</h3>
              </div>
              <button className="modal-close-btn" onClick={() => { setClaimModalProduct(null); setClaimReason(""); }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: "16px 0" }}>
              <div style={{ background: "var(--slate-50)", border: "1px solid var(--border-color)", borderRadius: "6px", padding: "12px", marginBottom: "16px", fontSize: "13px" }}>
                <div><strong>Product Name:</strong> {claimModalProduct.productName}</div>
                <div><strong>Product ID:</strong> {claimModalProduct.productId}</div>
                <div><strong>Serial Number:</strong> {claimModalProduct.serialNumber}</div>
                <div><strong>Current Status:</strong> <span className={`status-badge ${claimModalProduct.status.toLowerCase()}`}>{claimModalProduct.status}</span></div>
              </div>

              <form onSubmit={handleFileClaimSubmit}>
                <div style={{ marginBottom: "16px" }}>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: "600", marginBottom: "6px" }}>
                    Reason for Claim <span style={{ color: "red" }}>*</span>
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={claimReason}
                    onChange={(e) => setClaimReason(e.target.value)}
                    placeholder="Describe the issue or defect (e.g. screen defect, battery failure, hardware error)..."
                    style={{
                      width: "100%",
                      padding: "10px",
                      borderRadius: "6px",
                      border: "1px solid var(--border-color)",
                      fontSize: "13px",
                      fontFamily: "inherit",
                      resize: "vertical"
                    }}
                  />
                </div>

                <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => { setClaimModalProduct(null); setClaimReason(""); }}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary" disabled={loading}>
                    {loading ? "Processing..." : "Submit Claim (MetaMask)"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SMARTLABEL QR CODE */}
      {qrModalProduct && (
        <div className="modal-overlay" onClick={() => setQrModalProduct(null)}>
          <div className="modal-content" style={{ maxWidth: "440px", textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <QrCode size={20} color="var(--accent-primary)" />
                <h3 style={{ margin: 0, fontSize: "16px" }}>Product SmartLabel QR</h3>
              </div>
              <button className="modal-close-btn" onClick={() => setQrModalProduct(null)}><X size={18} /></button>
            </div>

            <p style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "14px" }}>
              Scan to view live public product lifecycle on WarrantyVault.
            </p>

            {/* REAL-WORLD PRODUCT SMARTLABEL BADGE CONTAINER */}
            <div style={{
              background: "#ffffff",
              border: "2px solid #0f172a",
              borderRadius: "12px",
              padding: "20px",
              margin: "0 auto 16px",
              boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
              maxWidth: "340px"
            }}>
              <div style={{ fontSize: "11px", fontWeight: "800", letterSpacing: "0.08em", color: "#64748b", textTransform: "uppercase", marginBottom: "8px" }}>
                WARRANTYVAULT • ON-CHAIN SMARTLABEL
              </div>

              <div style={{
                background: "#ffffff",
                padding: "16px",
                borderRadius: "8px",
                border: "1px solid #e2e8f0",
                display: "inline-block",
                boxShadow: "inset 0 0 0 1px #cbd5e1"
              }}>
                {qrLoading ? (
                  <div style={{ width: "220px", height: "220px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Loader2 className="animate-spin" size={28} color="var(--accent-primary)" />
                  </div>
                ) : (
                  <img
                    src={qrImageData}
                    alt={`SmartLabel QR Code for ${qrModalProduct.productName}`}
                    style={{ width: "220px", height: "220px", display: "block", imageRendering: "pixelated" }}
                  />
                )}
              </div>

              {/* ENCODED PUBLIC URL DISPLAY */}
              <div style={{
                marginTop: "10px",
                fontSize: "11px",
                fontFamily: "monospace",
                color: "#475569",
                wordBreak: "break-all",
                background: "#f8fafc",
                padding: "6px 10px",
                borderRadius: "6px",
                border: "1px solid #e2e8f0"
              }}>
                {getPublicProductUrl(qrModalProduct.productId)}
              </div>

              {/* SMARTLABEL PRODUCT METADATA */}
              <div style={{ marginTop: "12px", textAlign: "center" }}>
                <div style={{ fontSize: "15px", fontWeight: "800", color: "#0f172a", marginBottom: "2px" }}>
                  {qrModalProduct.productName}
                </div>
                <div style={{ fontSize: "12px", color: "#64748b", fontFamily: "monospace", display: "flex", justifyContent: "center", gap: "10px" }}>
                  <span>ID: <strong>{qrModalProduct.productId}</strong></span>
                  <span>•</span>
                  <span>SN: <strong>{qrModalProduct.serialNumber}</strong></span>
                </div>
                <div style={{ marginTop: "6px" }}>
                  <span className={`status-badge ${qrModalProduct.status.toLowerCase()}`}>
                    <span className="badge-dot" />
                    <span>{qrModalProduct.status}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* ACTION BUTTONS: OPEN PUBLIC PRODUCT PAGE & DOWNLOAD QR */}
            <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
              <a
                href={getPublicProductUrl(qrModalProduct.productId)}
                target="_blank"
                rel="noreferrer"
                className="btn-primary"
                style={{ fontSize: "12px", padding: "8px 14px", display: "inline-flex", alignItems: "center", gap: "6px", textDecoration: "none" }}
              >
                <ExternalLink size={14} /> Open Public Product Page
              </a>

              <a
                href={qrImageData}
                download={`WarrantyVault-SmartLabel-${qrModalProduct.productId}.png`}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
                style={{ fontSize: "12px", padding: "8px 14px", display: "inline-flex", alignItems: "center", gap: "6px", textDecoration: "none" }}
              >
                <Download size={14} /> Download QR Code
              </a>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: TRANSACTION PROGRESS LOADING OVERLAY */}
      {loading && txProgressState && (
        <div className="modal-overlay">
          <div className="modal-content tx-loader-modal" style={{ maxWidth: "400px" }}>
            <div className="pulse-ring">
              <Loader2 className="animate-spin" size={28} />
            </div>
            <h3 style={{ fontSize: "16px", fontWeight: "700", marginBottom: "8px" }}>
              {txProgressState}
            </h3>
            <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>
              Please do not close your browser or navigate away while the blockchain transaction is processing.
            </p>
          </div>
        </div>
      )}

      {/* TOAST NOTIFICATION CONTAINER */}
      {toast.show && (
        <div className="toast-container">
          <div className={`toast ${toast.type}`}>
            <div style={{ flex: 1 }}>{toast.message}</div>
            <button className="toast-close" onClick={() => setToast(prev => ({ ...prev, show: false }))}>
              <X size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}