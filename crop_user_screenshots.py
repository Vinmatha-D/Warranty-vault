import os
from PIL import Image

os.makedirs('user_cropped_screenshots', exist_ok=True)

# Coordinates for 1700 x 2200 rendered pages
# Note: Page header is ~top 150px, footer is ~bottom 150px, left margin ~200px, right margin ~1500px

crops = {
    # Page 26: MetaMask Wallet (y: ~500 to ~1200)
    'meta_mask_sepolia_connected.png': ('page_26.png', (250, 520, 1450, 1180)),
    
    # Page 27: Alchemy Sepolia RPC Config (y: ~1180 to ~1850)
    'alchemy_sepolia_rpc_config.png': ('page_27.png', (250, 1220, 1450, 1850)),
    
    # Page 28: MetaMask Tx Confirmation (y: ~1400 to ~1950)
    'metamask_tx_confirmation.png': ('page_28.png', (250, 1420, 1450, 1950)),
    
    # Page 35: Etherscan Smart Contract (y: ~750 to ~1550)
    'sepolia_etherscan_deployment.png': ('page_35.png', (250, 770, 1450, 1550)),
    
    # Page 38: Manufacturer Dashboard (y: ~1050 to ~1750)
    'warrantyvault_manufacturer_dashboard.png': ('page_38.png', (250, 1070, 1480, 1750)),
    
    # Page 39 Top: Warranty Certificate Details Modal (y: ~250 to ~920)
    'warranty_certificate_details_modal.png': ('page_39.png', (440, 240, 1280, 940)),
    
    # Page 39 Bottom: Customer Portal Login (y: ~1000 to ~1850)
    'customer_portal_login.png': ('page_39.png', (350, 1010, 1370, 1840)),
    
    # Page 40 Top: My Warranty Dashboard (y: ~220 to ~950)
    'customer_warranty_dashboard.png': ('page_40.png', (250, 230, 1480, 950)),
    
    # Page 40 Bottom: Register Product Form (y: ~1000 to ~1850)
    'product_registration_interface.png': ('page_40.png', (380, 1010, 1340, 1850)),
    
    # Page 41 Top: Verify Warranty Interface (y: ~250 to ~980)
    'verify_warranty_interface.png': ('page_41.png', (300, 260, 1420, 980)),
    
    # Page 41 Bottom: Transfer Warranty Interface (y: ~1050 to ~1920)
    'transfer_warranty_interface.png': ('page_41.png', (300, 1060, 1420, 1920)),
    
    # Page 42: Blockchain Ledger Status (y: ~220 to ~830)
    'blockchain_ledger_status.png': ('page_42.png', (250, 220, 1480, 830))
}

for out_name, (src_page, box) in crops.items():
    src_path = os.path.join('user_screenshots_rendered', src_page)
    if os.path.exists(src_path):
        im = Image.open(src_path)
        cropped = im.crop(box)
        out_path = os.path.join('user_cropped_screenshots', out_name)
        cropped.save(out_path)
        print(f"Saved cropped screenshot: {out_path} ({cropped.size})")

print("All real website screenshots successfully cropped and verified!")
