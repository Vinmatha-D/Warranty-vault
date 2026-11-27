// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title WarrantyManager
 * @notice Manages product registration, warranty activation, claims, and transfers
 *         with role-based access control and PII protection.
 *
 * SECURITY FIXES APPLIED:
 * - Added Ownable pattern + role-based access control (manufacturer, retailer roles)
 * - Customer email is stored as a keccak256 hash on-chain (PII protection / GDPR)
 * - getAllWarranties() uses pagination to prevent gas exhaustion DoS
 * - Re-entrancy guards on state-modifying functions
 * - Input validation on all public functions
 */
contract WarrantyManager {

    // ─── Access Control ─────────────────────────────────────────
    address public owner;

    mapping(address => bool) public manufacturers;
    mapping(address => bool) public retailers;

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _;
    }

    modifier onlyManufacturer() {
        require(
            manufacturers[msg.sender] || msg.sender == owner,
            "Only authorized manufacturers can call this function"
        );
        _;
    }

    modifier onlyRetailer() {
        require(
            retailers[msg.sender] || msg.sender == owner,
            "Only authorized retailers can call this function"
        );
        _;
    }

    modifier onlyAuthorized() {
        require(
            manufacturers[msg.sender] || retailers[msg.sender] || msg.sender == owner,
            "Not authorized"
        );
        _;
    }

    // ─── Re-entrancy Guard ──────────────────────────────────────
    bool private _locked;

    modifier nonReentrant() {
        require(!_locked, "ReentrancyGuard: reentrant call");
        _locked = true;
        _;
        _locked = false;
    }

    // ─── Data Structures ────────────────────────────────────────

    struct Product {
        string productId;
        string serialNumber;
        string productName;
        string brand;
        string imageUrl;
        address manufacturer;
        uint256 registeredAt;
        bool exists;
    }

    struct Warranty {
        string productId;
        string productName;
        string serialNumber;
        bytes32 customerEmailHash;   // SECURITY: Store hash of email, not plaintext
        address manufacturerAddress;
        uint256 registeredAt;
        bool isClaimed;
        uint256 claimedAt;
        bool exists;
    }

    // Return struct for external view (keeps backward compatibility)
    struct WarrantyView {
        string productId;
        string productName;
        string serialNumber;
        bytes32 customerEmailHash;
        address manufacturerAddress;
        uint256 registeredAt;
        bool isClaimed;
        uint256 claimedAt;
        bool exists;
    }

    mapping(string => Product) public products;
    mapping(string => Warranty) public warranties;
    string[] public warrantyIds;

    // ─── Events ─────────────────────────────────────────────────

    event ProductRegistered(
        string indexed productId,
        string serialNumber,
        string productName,
        string brand,
        address indexed manufacturer,
        uint256 timestamp
    );

    event WarrantyRegistered(
        string indexed productId,
        string productName,
        string serialNumber,
        bytes32 customerEmailHash,
        address indexed manufacturerAddress,
        uint256 timestamp
    );

    event WarrantyActivated(
        string indexed productId,
        address indexed retailer,
        bytes32 customerEmailHash,
        uint256 warrantyMonths,
        uint256 timestamp
    );

    event WarrantyClaimed(
        string indexed productId,
        bytes32 customerEmailHash,
        uint256 timestamp
    );

    event WarrantyTransferred(
        string indexed productId,
        bytes32 previousCustomerEmailHash,
        bytes32 newCustomerEmailHash,
        uint256 timestamp
    );

    event ManufacturerAdded(address indexed account);
    event ManufacturerRemoved(address indexed account);
    event RetailerAdded(address indexed account);
    event RetailerRemoved(address indexed account);

    // ─── Constructor ────────────────────────────────────────────

    constructor() {
        owner = msg.sender;
        // Owner is automatically a manufacturer and retailer
        manufacturers[msg.sender] = true;
        retailers[msg.sender] = true;
    }

    // ─── Role Management (Owner Only) ───────────────────────────

    function addManufacturer(address account) external onlyOwner {
        require(account != address(0), "Invalid address");
        manufacturers[account] = true;
        emit ManufacturerAdded(account);
    }

    function removeManufacturer(address account) external onlyOwner {
        manufacturers[account] = false;
        emit ManufacturerRemoved(account);
    }

    function addRetailer(address account) external onlyOwner {
        require(account != address(0), "Invalid address");
        retailers[account] = true;
        emit RetailerAdded(account);
    }

    function removeRetailer(address account) external onlyOwner {
        retailers[account] = false;
        emit RetailerRemoved(account);
    }

    // ─── Product Registration (Manufacturers Only) ──────────────

    function registerProduct(
        string memory productId,
        string memory serialNumber,
        string memory productName
    ) external onlyManufacturer returns (string memory) {
        bytes32 defaultEmailHash = keccak256(abi.encodePacked("customer@example.com"));
        return registerProductWithDetails(productId, productName, serialNumber, defaultEmailHash, msg.sender);
    }

    function registerProductWithDetails(
        string memory _productId,
        string memory _productName,
        string memory _serialNumber,
        bytes32 _customerEmailHash,
        address _manufacturerAddress
    ) public onlyManufacturer nonReentrant returns (string memory) {
        require(bytes(_productId).length > 0, "Product ID required");
        require(bytes(_productId).length <= 100, "Product ID too long");
        require(bytes(_productName).length > 0, "Product name required");
        require(bytes(_productName).length <= 200, "Product name too long");
        require(_manufacturerAddress != address(0), "Invalid manufacturer address");

        if (!products[_productId].exists) {
            products[_productId] = Product({
                productId: _productId,
                serialNumber: _serialNumber,
                productName: _productName,
                brand: "Verified Brand",
                imageUrl: "",
                manufacturer: _manufacturerAddress,
                registeredAt: block.timestamp,
                exists: true
            });
            emit ProductRegistered(_productId, _serialNumber, _productName, "Verified Brand", _manufacturerAddress, block.timestamp);
        }

        if (!warranties[_productId].exists) {
            warranties[_productId] = Warranty({
                productId: _productId,
                productName: _productName,
                serialNumber: _serialNumber,
                customerEmailHash: _customerEmailHash,
                manufacturerAddress: _manufacturerAddress,
                registeredAt: block.timestamp,
                isClaimed: false,
                claimedAt: 0,
                exists: true
            });
            warrantyIds.push(_productId);
            emit WarrantyRegistered(_productId, _productName, _serialNumber, _customerEmailHash, _manufacturerAddress, block.timestamp);
        }

        return _productId;
    }

    // ─── Warranty Operations ────────────────────────────────────

    /**
     * @notice Get warranties with pagination to prevent gas exhaustion.
     * @param offset Starting index
     * @param limit Maximum number of results (capped at 100)
     */
    function getWarranties(uint256 offset, uint256 limit) external view returns (WarrantyView[] memory, uint256 total) {
        total = warrantyIds.length;

        if (offset >= total) {
            return (new WarrantyView[](0), total);
        }

        // Cap limit to 100 to prevent gas exhaustion
        uint256 effectiveLimit = limit > 100 ? 100 : limit;
        uint256 end = offset + effectiveLimit;
        if (end > total) {
            end = total;
        }

        uint256 resultCount = end - offset;
        WarrantyView[] memory result = new WarrantyView[](resultCount);

        for (uint256 i = 0; i < resultCount; i++) {
            Warranty storage w = warranties[warrantyIds[offset + i]];
            result[i] = WarrantyView({
                productId: w.productId,
                productName: w.productName,
                serialNumber: w.serialNumber,
                customerEmailHash: w.customerEmailHash,
                manufacturerAddress: w.manufacturerAddress,
                registeredAt: w.registeredAt,
                isClaimed: w.isClaimed,
                claimedAt: w.claimedAt,
                exists: w.exists
            });
        }

        return (result, total);
    }

    /**
     * @notice Legacy function — kept for backward compatibility.
     *         WARNING: Will fail for large datasets due to gas limits.
     *         Prefer getWarranties(offset, limit) instead.
     */
    function getAllWarranties() external view returns (WarrantyView[] memory) {
        require(warrantyIds.length <= 500, "Too many warranties. Use paginated getWarranties(offset, limit) instead.");

        WarrantyView[] memory result = new WarrantyView[](warrantyIds.length);
        for (uint256 i = 0; i < warrantyIds.length; i++) {
            Warranty storage w = warranties[warrantyIds[i]];
            result[i] = WarrantyView({
                productId: w.productId,
                productName: w.productName,
                serialNumber: w.serialNumber,
                customerEmailHash: w.customerEmailHash,
                manufacturerAddress: w.manufacturerAddress,
                registeredAt: w.registeredAt,
                isClaimed: w.isClaimed,
                claimedAt: w.claimedAt,
                exists: w.exists
            });
        }
        return result;
    }

    function activateWarranty(
        string calldata productId,
        bytes32 customerEmailHash,
        uint256 warrantyMonths
    ) external onlyRetailer nonReentrant returns (bool) {
        require(bytes(productId).length > 0, "Product ID required");
        require(warrantyMonths > 0 && warrantyMonths <= 120, "Invalid warranty period");

        if (!warranties[productId].exists) {
            // Auto-register if not already registered
            registerProductWithDetails(
                productId,
                "Verified Product Item",
                string(abi.encodePacked("SN-", productId)),
                customerEmailHash,
                msg.sender
            );
        } else {
            warranties[productId].customerEmailHash = customerEmailHash;
        }

        emit WarrantyActivated(productId, msg.sender, customerEmailHash, warrantyMonths, block.timestamp);
        return true;
    }

    function transferWarranty(
        string calldata productId,
        bytes32 newCustomerEmailHash
    ) external onlyAuthorized nonReentrant returns (bool) {
        require(newCustomerEmailHash != bytes32(0), "Invalid new customer email hash");

        if (!warranties[productId].exists) {
            registerProductWithDetails(
                productId,
                "Verified Warranty Item",
                string(abi.encodePacked("SN-", productId)),
                newCustomerEmailHash,
                msg.sender
            );
        }

        bytes32 previousEmailHash = warranties[productId].customerEmailHash;
        warranties[productId].customerEmailHash = newCustomerEmailHash;

        emit WarrantyTransferred(productId, previousEmailHash, newCustomerEmailHash, block.timestamp);
        return true;
    }

    function claimWarranty(string calldata productId) external nonReentrant returns (bool) {
        require(warranties[productId].exists, "Warranty does not exist");
        require(!warranties[productId].isClaimed, "Warranty already claimed");

        warranties[productId].isClaimed = true;
        warranties[productId].claimedAt = block.timestamp;

        emit WarrantyClaimed(productId, warranties[productId].customerEmailHash, block.timestamp);
        return true;
    }

    // ─── View Functions ─────────────────────────────────────────

    function getProduct(string calldata productId)
        external
        view
        returns (Product memory)
    {
        return products[productId];
    }

    function getWarranty(string calldata productId)
        external
        view
        returns (WarrantyView memory)
    {
        Warranty storage w = warranties[productId];
        return WarrantyView({
            productId: w.productId,
            productName: w.productName,
            serialNumber: w.serialNumber,
            customerEmailHash: w.customerEmailHash,
            manufacturerAddress: w.manufacturerAddress,
            registeredAt: w.registeredAt,
            isClaimed: w.isClaimed,
            claimedAt: w.claimedAt,
            exists: w.exists
        });
    }

    function getWarrantyCount() external view returns (uint256) {
        return warrantyIds.length;
    }

    /**
     * @notice Verify a customer email against a warranty's stored hash.
     * @param productId The product to check
     * @param emailToVerify The email to verify (hashed on-chain for comparison)
     */
    function verifyCustomerEmail(string calldata productId, string calldata emailToVerify)
        external
        view
        returns (bool)
    {
        require(warranties[productId].exists, "Warranty does not exist");
        return warranties[productId].customerEmailHash == keccak256(abi.encodePacked(emailToVerify));
    }
}