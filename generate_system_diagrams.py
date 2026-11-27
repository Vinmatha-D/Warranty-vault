import os
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.patches as patches

os.makedirs('report_assets', exist_ok=True)
plt.rcParams['font.family'] = 'serif'
plt.rcParams['font.serif'] = ['Times New Roman', 'DejaVu Serif']

# ==============================================================================
# FIG 3.6: Use-Case Diagram
# ==============================================================================
def create_use_case_diagram():
    fig, ax = plt.subplots(figsize=(10, 7), dpi=300)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 75)
    ax.axis('off')

    # System boundary box
    sys_box = patches.FancyBboxPatch((24, 4), 52, 67, boxstyle="round,pad=1", ec="#475569", fc="#f8fafc", lw=1.5)
    ax.add_patch(sys_box)
    ax.text(50, 68, "WarrantyVault System Boundary", ha='center', va='center', fontsize=12, fontweight='bold', color='#1e293b')

    # Actors (Left: Manufacturer, Retailer; Right: Customer, Public Verifier)
    actors = [
        ("Manufacturer", 10, 56, "#2563eb"),
        ("Retailer", 10, 26, "#059669"),
        ("Customer / Owner", 88, 56, "#d97706"),
        ("Public Verifier", 88, 26, "#7c3aed")
    ]
    for name, ax_x, ax_y, col in actors:
        # Draw stick figure head and body
        ax.add_patch(patches.Circle((ax_x, ax_y + 3), 2.2, ec=col, fc="#ffffff", lw=1.8))
        ax.plot([ax_x, ax_x], [ax_y + 0.8, ax_y - 3.5], color=col, lw=2)
        ax.plot([ax_x - 3, ax_x + 3], [ax_y - 0.5, ax_y - 0.5], color=col, lw=1.8)
        ax.plot([ax_x, ax_x - 2.5], [ax_y - 3.5, ax_y - 7.5], color=col, lw=1.8)
        ax.plot([ax_x, ax_x + 2.5], [ax_y - 3.5, ax_y - 7.5], color=col, lw=1.8)
        ax.text(ax_x, ax_y - 9.5, name, ha='center', va='center', fontsize=9, fontweight='bold', color=col)

    # Use Cases (Ovals inside boundary)
    use_cases = [
        ("Register Product & Mint Identity", 50, 60, "#eff6ff", "#3b82f6"),
        ("Activate Warranty Term & Invoice", 50, 49, "#ecfdf5", "#10b981"),
        ("View Personal Warranties & Wallet", 50, 38, "#fffbeb", "#f59e0b"),
        ("Initiate Resale Warranty Transfer", 50, 27, "#faf5ff", "#8b5cf6"),
        ("File Warranty Repair Claim", 50, 16, "#fee2e2", "#ef4444"),
        ("Zero-Gas Public Verification & QR Scan", 50, 7, "#ecfeff", "#06b6d4")
    ]

    for uc_title, ux, uy, fc, ec in use_cases:
        ellipse = patches.Ellipse((ux, uy), 42, 6.8, ec=ec, fc=fc, lw=1.5)
        ax.add_patch(ellipse)
        ax.text(ux, uy, uc_title, ha='center', va='center', fontsize=8.5, fontweight='bold', color='#1e293b')

    # Association Lines
    # Manufacturer -> UC1, UC6
    ax.plot([14, 29], [56, 60], color="#94a3b8", lw=1.2)
    ax.plot([14, 29], [54, 7], color="#94a3b8", lw=1.2, linestyle=':')

    # Retailer -> UC2, UC6
    ax.plot([14, 29], [27, 49], color="#94a3b8", lw=1.2)
    ax.plot([14, 29], [25, 7], color="#94a3b8", lw=1.2, linestyle=':')

    # Customer -> UC3, UC4, UC5, UC6
    ax.plot([82, 71], [56, 38], color="#94a3b8", lw=1.2)
    ax.plot([82, 71], [54, 27], color="#94a3b8", lw=1.2)
    ax.plot([82, 71], [52, 16], color="#94a3b8", lw=1.2)
    ax.plot([82, 71], [50, 7], color="#94a3b8", lw=1.2, linestyle=':')

    # Public Verifier -> UC6
    ax.plot([82, 71], [26, 7], color="#94a3b8", lw=1.5)

    plt.tight_layout()
    plt.savefig('report_assets/fig3_6_use_case_diagram.png', dpi=300, bbox_inches='tight')
    plt.close()

# ==============================================================================
# FIG 3.7: Sequence Diagram for Product Registration & Warranty Creation
# ==============================================================================
def create_seq_diagram_registration():
    fig, ax = plt.subplots(figsize=(10, 6.8), dpi=300)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 70)
    ax.axis('off')

    outer_box = patches.FancyBboxPatch((2, 2), 96, 66, boxstyle="round,pad=1", ec="#cccccc", fc="#fafbfc", lw=1.5)
    ax.add_patch(outer_box)
    ax.text(50, 65, "Sequence Diagram: Product Registration & Warranty Minting", ha='center', va='center', fontsize=12.5, fontweight='bold', color='#1e293b')

    lifelines = [
        ("Manufacturer", 12, "#3b82f6"),
        ("React Frontend", 31, "#10b981"),
        ("MetaMask Wallet", 50, "#f59e0b"),
        ("Sepolia Contract", 69, "#8b5cf6"),
        ("Backend & Atlas", 88, "#06b6d4")
    ]

    for name, x, col in lifelines:
        box = patches.FancyBboxPatch((x - 8, 56), 16, 5.5, boxstyle="round,pad=0.3", ec=col, fc="#ffffff", lw=1.5)
        ax.add_patch(box)
        ax.text(x, 58.7, name, ha='center', va='center', fontsize=8, fontweight='bold', color=col)
        # Lifeline dotted vertical
        ax.plot([x, x], [56, 8], color="#cbd5e1", lw=1.2, linestyle='--')

    messages = [
        ("1. Enter product details (PID, Serial, Brand)", 12, 31, 51, "->"),
        ("2. Request transaction signature", 31, 50, 45, "->"),
        ("3. Confirm & sign transaction (Sepolia)", 50, 69, 39, "->"),
        ("4. Execute registerProductWithDetails()", 69, 69, 34, "loop"),
        ("5. Emit ProductRegistered & WarrantyRegistered", 69, 31, 28, "<-"),
        ("6. Post record & txHash to /api/warranty/register", 31, 88, 22, "->"),
        ("7. Compute canonical SHA-256 & persist MongoDB", 88, 88, 17, "loop"),
        ("8. 201 Created & display verified product card", 88, 12, 11, "<-")
    ]

    for label, x1, x2, y, typ in messages:
        if typ == "->":
            ax.annotate('', xy=(x2, y), xytext=(x1, y), arrowprops=dict(arrowstyle="->", color="#1e293b", lw=1.2))
            ax.text((x1 + x2)/2, y + 1.5, label, ha='center', va='center', fontsize=7.2, color='#334155')
        elif typ == "<-":
            ax.annotate('', xy=(x1, y), xytext=(x2, y), arrowprops=dict(arrowstyle="->", color="#059669", lw=1.2, linestyle='--'))
            ax.text((x1 + x2)/2, y + 1.5, label, ha='center', va='center', fontsize=7.2, color='#065f46')
        elif typ == "loop":
            ax.add_patch(patches.FancyBboxPatch((x1 - 1, y - 2), 2, 4, ec="#94a3b8", fc="#e2e8f0", lw=1))
            ax.text(x1 + 8, y, label, ha='left', va='center', fontsize=7, color='#475569')

    plt.tight_layout()
    plt.savefig('report_assets/fig3_7_seq_registration.png', dpi=300, bbox_inches='tight')
    plt.close()

# ==============================================================================
# FIG 3.8: Sequence Diagram for Warranty Verification & Claim / Transfer
# ==============================================================================
def create_seq_diagram_verification():
    fig, ax = plt.subplots(figsize=(10, 6.8), dpi=300)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 70)
    ax.axis('off')

    outer_box = patches.FancyBboxPatch((2, 2), 96, 66, boxstyle="round,pad=1", ec="#cccccc", fc="#fafbfc", lw=1.5)
    ax.add_patch(outer_box)
    ax.text(50, 65, "Sequence Diagram: Zero-Gas Public Verification & Audit Pipeline", ha='center', va='center', fontsize=12.5, fontweight='bold', color='#1e293b')

    lifelines = [
        ("Public Verifier", 15, "#7c3aed"),
        ("React Client", 38, "#3b82f6"),
        ("Express Backend", 62, "#10b981"),
        ("Sepolia RPC", 85, "#8b5cf6")
    ]

    for name, x, col in lifelines:
        box = patches.FancyBboxPatch((x - 8, 56), 16, 5.5, boxstyle="round,pad=0.3", ec=col, fc="#ffffff", lw=1.5)
        ax.add_patch(box)
        ax.text(x, 58.7, name, ha='center', va='center', fontsize=8, fontweight='bold', color=col)
        ax.plot([x, x], [56, 8], color="#cbd5e1", lw=1.2, linestyle='--')

    messages = [
        ("1. Input Product ID or scan QR SmartLabel", 15, 38, 50, "->"),
        ("2. GET /api/verify/product/:productId", 38, 62, 44, "->"),
        ("3. Query MongoDB & in-memory cache", 62, 62, 38, "loop"),
        ("4. Recompute canonical SHA-256 hash & compare", 62, 62, 32, "loop"),
        ("5. Zero-gas JSON-RPC view call (getWarranty)", 62, 85, 26, "->"),
        ("6. Return on-chain state & existence flag", 85, 62, 20, "<-"),
        ("7. Mask customer PII (e.g. v***d@domain.com)", 62, 62, 15, "loop"),
        ("8. Return JSON payload + Etherscan link", 62, 38, 11, "<-"),
        ("9. Render green VERIFIED AUTHENTIC badge", 38, 15, 7, "<-")
    ]

    for label, x1, x2, y, typ in messages:
        if typ == "->":
            ax.annotate('', xy=(x2, y), xytext=(x1, y), arrowprops=dict(arrowstyle="->", color="#1e293b", lw=1.2))
            ax.text((x1 + x2)/2, y + 1.5, label, ha='center', va='center', fontsize=7.2, color='#334155')
        elif typ == "<-":
            ax.annotate('', xy=(x1, y), xytext=(x2, y), arrowprops=dict(arrowstyle="->", color="#059669", lw=1.2, linestyle='--'))
            ax.text((x1 + x2)/2, y + 1.5, label, ha='center', va='center', fontsize=7.2, color='#065f46')
        elif typ == "loop":
            ax.add_patch(patches.FancyBboxPatch((x1 - 1, y - 1.5), 2, 3, ec="#94a3b8", fc="#e2e8f0", lw=1))
            ax.text(x1 + 3, y, label, ha='left', va='center', fontsize=7, color='#475569')

    plt.tight_layout()
    plt.savefig('report_assets/fig3_8_seq_verification.png', dpi=300, bbox_inches='tight')
    plt.close()

# ==============================================================================
# FIG 3.9: Blockchain Interaction & Component Responsibilities Diagram
# ==============================================================================
def create_blockchain_interaction_diagram():
    fig, ax = plt.subplots(figsize=(10, 6.5), dpi=300)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 70)
    ax.axis('off')

    outer_box = patches.FancyBboxPatch((2, 2), 96, 66, boxstyle="round,pad=1", ec="#cccccc", fc="#fafbfc", lw=1.5)
    ax.add_patch(outer_box)
    ax.text(50, 65, "On-Chain vs Off-Chain Architectural Responsibilities", ha='center', va='center', fontsize=12.5, fontweight='bold', color='#1e293b')

    # Left Box: Off-Chain Application Layer
    off_box = patches.FancyBboxPatch((5, 8), 42, 53, boxstyle="round,pad=0.8", ec="#3b82f6", fc="#eff6ff", lw=1.8)
    ax.add_patch(off_box)
    ax.text(26, 57, "Off-Chain Application Layer\n(React + Express + MongoDB Atlas)", ha='center', va='center', fontsize=10, fontweight='bold', color='#1d4ed8')
    off_text = (
        "• Full Customer Profile & Organization Details\n"
        "• Plaintext Customer Email & Auth Passwords (Bcrypt)\n"
        "• High-Resolution Hardware Images & Invoices\n"
        "• Canonical SHA-256 Identity Pre-Computation\n"
        "• Dynamic Matrix QR Code (Base64 DataURL)\n"
        "• Rate Limiting, Helmet Security & CORS Filtering\n"
        "• In-Memory Fast Fallback Resilience Store"
    )
    ax.text(7, 34, off_text, ha='left', va='center', fontsize=8, color='#1e293b', linespacing=1.6)

    # Right Box: On-Chain Blockchain Consensus Layer
    on_box = patches.FancyBboxPatch((53, 8), 42, 53, boxstyle="round,pad=0.8", ec="#8b5cf6", fc="#f5f3ff", lw=1.8)
    ax.add_patch(on_box)
    ax.text(74, 57, "On-Chain Consensus Layer\n(Ethereum Sepolia - WarrantyManager.sol)", ha='center', va='center', fontsize=10, fontweight='bold', color='#6d28d9')
    on_text = (
        "• Immutable Product Struct (exists, registeredAt)\n"
        "• Keccak-256 Customer Email Hashes (PII Protected)\n"
        "• Manufacturer & Retailer Role-Based Access Guards\n"
        "• ReentrancyGuard State Protection\n"
        "• Permanent Claim Timestamps (isClaimed, claimedAt)\n"
        "• Transfer Events (previousEmailHash -> newHash)\n"
        "• Zero-Gas JSON-RPC Public View Query Calls"
    )
    ax.text(55, 34, on_text, ha='left', va='center', fontsize=8, color='#1e293b', linespacing=1.6)

    # Middle Bridge
    ax.annotate('Alchemy RPC / Ethers.js v6\nState Sync & Event Ingestion', xy=(53, 35), xytext=(47, 35),
                arrowprops=dict(arrowstyle="<->", color="#059669", lw=2),
                ha='center', va='bottom', fontsize=7.5, fontweight='bold', color='#047857')

    plt.tight_layout()
    plt.savefig('report_assets/fig3_9_blockchain_interaction.png', dpi=300, bbox_inches='tight')
    plt.close()

# ==============================================================================
# FIG 3.10: Deployment Diagram
# ==============================================================================
def create_deployment_diagram():
    fig, ax = plt.subplots(figsize=(10, 6.5), dpi=300)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 70)
    ax.axis('off')

    outer_box = patches.FancyBboxPatch((2, 2), 96, 66, boxstyle="round,pad=1", ec="#cccccc", fc="#fafbfc", lw=1.5)
    ax.add_patch(outer_box)
    ax.text(50, 65, "WarrantyVault Physical & Cloud Deployment Architecture", ha='center', va='center', fontsize=12.5, fontweight='bold', color='#1e293b')

    nodes = [
        ("Client Tier", 6, 20, 24, 38, "#eff6ff", "#3b82f6", 
         "End-User Device\n• Desktop / Smartphone\n• Modern Web Browser\n• MetaMask Extension\n• Device Camera (QR Scanner)"),
        ("App Server Tier", 38, 20, 24, 38, "#ecfdf5", "#10b981", 
         "Node.js & Express Host\n• Port 3000 / 5173\n• TypeScript Runtime\n• Zod Schema Validator\n• In-Memory Local Cache\n• Ethers.js Wallet Engine"),
        ("Persistence & Consensus", 70, 20, 24, 38, "#faf5ff", "#8b5cf6", 
         "Cloud & EVM Network\n• MongoDB Atlas Cluster\n  (Replica Set, Mongoose)\n• Alchemy RPC Gateway\n• Ethereum Sepolia Nodes\n  (Chain ID: 11155111)")
    ]

    for title, x, y, w, h, fc, ec, desc in nodes:
        node_box = patches.FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.8", ec=ec, fc=fc, lw=1.8)
        ax.add_patch(node_box)
        ax.text(x + w/2, y + h - 4, title, ha='center', va='center', fontsize=9.5, fontweight='bold', color='#1e293b')
        ax.text(x + 2, y + h/2 - 2, desc, ha='left', va='center', fontsize=7.5, color='#334155', linespacing=1.3)

    # Connections between nodes
    ax.annotate('HTTPS / WSS\nREST & JSON', xy=(38, 38), xytext=(30, 38),
                arrowprops=dict(arrowstyle="<->", color="#64748b", lw=2),
                ha='center', va='bottom', fontsize=7, color='#475569')

    ax.annotate('TLS / JSON-RPC\nTLS (Port 27017)', xy=(70, 38), xytext=(62, 38),
                arrowprops=dict(arrowstyle="<->", color="#64748b", lw=2),
                ha='center', va='bottom', fontsize=7, color='#475569')

    plt.tight_layout()
    plt.savefig('report_assets/fig3_10_deployment_diagram.png', dpi=300, bbox_inches='tight')
    plt.close()

if __name__ == '__main__':
    create_use_case_diagram()
    create_seq_diagram_registration()
    create_seq_diagram_verification()
    create_blockchain_interaction_diagram()
    create_deployment_diagram()
    print("All additional system design diagrams successfully generated!")
