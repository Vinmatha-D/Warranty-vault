import { spawn, execSync } from "child_process";
import http from "http";
import fs from "fs";
import path from "path";

const BLOCKCHAIN_DIR = path.resolve(__dirname, "..");
const ROOT_DIR = path.resolve(BLOCKCHAIN_DIR, "..");
const BACKEND_DIR = path.join(ROOT_DIR, "backend");
const FRONTEND_DIR = path.join(ROOT_DIR, "frontend");
const FRONTEND_CONTRACT_TS = path.join(FRONTEND_DIR, "src", "contract.ts");
const ROOT_ENV = path.join(ROOT_DIR, ".env");
const BACKEND_ENV = path.join(BACKEND_DIR, ".env");
const BLOCKCHAIN_ENV = path.join(BLOCKCHAIN_DIR, ".env");
const FRONTEND_ENV = path.join(FRONTEND_DIR, ".env");
const CHAIN_DATA_FILE = path.join(BACKEND_DIR, "data", "chain.json");

const RPC_HOST = "127.0.0.1";
const RPC_PORT = 8545;
const RPC_URL = `http://${RPC_HOST}:${RPC_PORT}`;

function updateEnvFile(filePath: string, updates: Record<string, string>): void {
  let content = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf-8") : "";
  for (const [key, value] of Object.entries(updates)) {
    const regex = new RegExp(`^${key}=.*$`, "m");
    if (regex.test(content)) {
      content = content.replace(regex, `${key}=${value}`);
    } else {
      content = content.trim() ? `${content.trim()}\n${key}=${value}\n` : `${key}=${value}\n`;
    }
  }
  fs.writeFileSync(filePath, content, "utf-8");
}

function checkRpcHealth(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.request(
      {
        host: RPC_HOST,
        port: RPC_PORT,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        timeout: 1000,
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const parsed = JSON.parse(data);
            if (parsed && parsed.result) return resolve(true);
          } catch (e) {}
          resolve(false);
        });
      }
    );
    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.write(JSON.stringify({ jsonrpc: "2.0", method: "net_version", params: [], id: 1 }));
    req.end();
  });
}

async function waitForRpc(maxWaitMs = 15000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    const ok = await checkRpcHealth();
    if (ok) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function main() {
  console.log("\n=======================================================");
  console.log("⚡ HARDHAT NODE LIFECYCLE & DEPLOYMENT AUTOMATOR (TypeScript)");
  console.log("=======================================================\n");

  console.log("📡 1. Launching Hardhat Node...");
  const nodeProcess = spawn("npx", ["hardhat", "node"], {
    cwd: BLOCKCHAIN_DIR,
    stdio: ["inherit", "pipe", "pipe"],
    shell: true,
  });

  let isNodeAlive = true;
  nodeProcess.on("exit", (code) => {
    isNodeAlive = false;
    if (code !== 0 && code !== null) {
      console.error(`\n❌ Hardhat Node exited unexpectedly with code ${code}`);
      process.exit(code);
    }
  });

  let startupLogs = "";
  const onData = (chunk: any) => {
    startupLogs += chunk.toString();
  };
  nodeProcess.stdout?.on("data", onData);
  nodeProcess.stderr?.on("data", onData);

  process.stdout.write("⏳ Waiting for RPC endpoint http://127.0.0.1:8545 to become responsive");
  const ready = await waitForRpc(20000);
  console.log("");

  if (!ready || !isNodeAlive) {
    console.error("❌ Failed to connect to Hardhat Node RPC within timeout.");
    if (startupLogs) {
      console.error("\nNode Output:\n", startupLogs);
    }
    nodeProcess.kill();
    process.exit(1);
  }

  console.log("✅ Hardhat Node RPC is live at http://127.0.0.1:8545!\n");

  console.log("🚀 2. Deploying WarrantyManager Smart Contract...");
  let deployOutput = "";
  try {
    deployOutput = execSync("npx hardhat run scripts/deploy-and-sync.ts --network localhost", {
      cwd: BLOCKCHAIN_DIR,
      stdio: "pipe",
    }).toString();
  } catch (err: any) {
    console.error("❌ Failed to deploy smart contract:");
    console.error(err.stdout ? err.stdout.toString() : err.message);
    nodeProcess.kill();
    process.exit(1);
  }

  const addrMatch = deployOutput.match(/deployed to:\s*(0x[a-fA-F0-9]{40})/i);
  const contractAddress = addrMatch ? addrMatch[1] : null;

  if (!contractAddress) {
    console.warn("⚠️  Could not parse contract address from deployment output");
  } else {
    console.log(`✅ Smart Contract deployed at: ${contractAddress}\n`);

    console.log("📝 3. Syncing Contract Address to Required Locations:");

    updateEnvFile(ROOT_ENV, {
      CONTRACT_ADDRESS: contractAddress,
      HARDHAT_RPC_URL: RPC_URL,
      CHAIN_ID: "31337",
    });
    console.log(`   ✓ Root .env updated (${ROOT_ENV})`);

    updateEnvFile(BACKEND_ENV, {
      CONTRACT_ADDRESS: contractAddress,
      HARDHAT_RPC_URL: RPC_URL,
      CHAIN_ID: "31337",
    });
    console.log(`   ✓ Backend .env updated (${BACKEND_ENV})`);

    updateEnvFile(BLOCKCHAIN_ENV, {
      CONTRACT_ADDRESS: contractAddress,
      HARDHAT_RPC_URL: RPC_URL,
      CHAIN_ID: "31337",
    });
    console.log(`   ✓ Blockchain .env updated (${BLOCKCHAIN_ENV})`);

    updateEnvFile(FRONTEND_ENV, {
      VITE_CONTRACT_ADDRESS: contractAddress,
      VITE_HARDHAT_RPC_URL: RPC_URL,
      VITE_CHAIN_ID: "31337",
    });
    console.log(`   ✓ Frontend .env updated (${FRONTEND_ENV})`);

    if (fs.existsSync(FRONTEND_CONTRACT_TS)) {
      let jsContent = fs.readFileSync(FRONTEND_CONTRACT_TS, "utf-8");
      jsContent = jsContent.replace(
        /export const CONTRACT_ADDRESS = "0x[a-fA-F0-9]{40}";/,
        `export const CONTRACT_ADDRESS = "${contractAddress}";`
      );
      fs.writeFileSync(FRONTEND_CONTRACT_TS, jsContent, "utf-8");
      console.log(`   ✓ Frontend contract config updated (${FRONTEND_CONTRACT_TS})`);
    }

    if (fs.existsSync(CHAIN_DATA_FILE)) {
      try {
        fs.unlinkSync(CHAIN_DATA_FILE);
        console.log(`   ✓ Reset backend ledger cache (${CHAIN_DATA_FILE})`);
      } catch (e) {}
    }
  }

  console.log("\n=======================================================");
  console.log("🎉 DEPLOYMENT COMPLETE & SYNCED!");
  console.log("=======================================================");
  console.log(`📌 Contract Address : ${contractAddress || "N/A"}`);
  console.log(`🌐 Network RPC URL  : ${RPC_URL}`);
  console.log(`🔗 Chain ID         : 31337`);
  console.log("=======================================================");
  console.log("📡 STREAMING LIVE HARDHAT NODE LOGS (Press Ctrl+C to stop)");
  console.log("=======================================================\n");

  nodeProcess.stdout?.removeListener("data", onData);
  nodeProcess.stderr?.removeListener("data", onData);

  nodeProcess.stdout?.pipe(process.stdout);
  nodeProcess.stderr?.pipe(process.stderr);

  const cleanup = () => {
    console.log("\n🛑 Stopping Hardhat Node...");
    try {
      nodeProcess.kill("SIGINT");
    } catch (e) {}
    process.exit(0);
  };

  process.on("SIGINT", cleanup);
  process.on("SIGTERM", cleanup);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
