// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract WarrantyManager {
    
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
        address retailer;
        address customer;
        uint256 activatedAt;
        uint256 warrantyMonths;
        uint256 totalDays;
        bool isActive;
        bool isClaimed;
        uint256 claimedAt;
    }
    
    mapping(string => Product) public products;
    mapping(string => Warranty) public warranties;
    
    event ProductRegistered(
        string indexed productId,
        string serialNumber,
        string productName,
        string brand,
        address indexed manufacturer,
        uint256 timestamp
    );
    
    event WarrantyActivated(
        string indexed productId,
        address indexed retailer,
        address indexed customer,
        uint256 warrantyMonths,
        uint256 timestamp
    );
    
    event WarrantyClaimed(
        string indexed productId,
        address indexed customer,
        uint256 timestamp
    );

    event WarrantyTransferred(
        string indexed productId,
        address indexed previousOwner,
        address indexed newOwner,
        uint256 timestamp
    );
    
    function registerProduct(
        string memory productId,
        string memory serialNumber,
        string memory productName
    ) external returns (string memory) {
        return registerProductWithDetails(productId, serialNumber, productName, "Generic Brand", "");
    }

    function registerProductWithDetails(
        string memory productId,
        string memory serialNumber,
        string memory productName,
        string memory brand,
        string memory imageUrl
    ) public returns (string memory) {
        if (!products[productId].exists) {
            products[productId] = Product({
                productId: productId,
                serialNumber: serialNumber,
                productName: productName,
                brand: brand,
                imageUrl: imageUrl,
                manufacturer: msg.sender,
                registeredAt: block.timestamp,
                exists: true
            });
            emit ProductRegistered(productId, serialNumber, productName, brand, msg.sender, block.timestamp);
        }

        if (!warranties[productId].isActive) {
            warranties[productId] = Warranty({
                productId: productId,
                retailer: msg.sender,
                customer: msg.sender,
                activatedAt: block.timestamp,
                warrantyMonths: 24,
                totalDays: 730,
                isActive: true,
                isClaimed: false,
                claimedAt: 0
            });
            emit WarrantyActivated(productId, msg.sender, msg.sender, 24, block.timestamp);
        }

        return productId;
    }
    
    function activateWarranty(
        string calldata productId,
        address customerAddress,
        uint256 warrantyMonths
    ) external returns (bool) {
        if (!products[productId].exists) {
            products[productId] = Product({
                productId: productId,
                serialNumber: string(abi.encodePacked("SN-", productId)),
                productName: "Verified Product Item",
                brand: "Verified Brand",
                imageUrl: "",
                manufacturer: msg.sender,
                registeredAt: block.timestamp,
                exists: true
            });
            emit ProductRegistered(productId, string(abi.encodePacked("SN-", productId)), "Verified Product Item", "Verified Brand", msg.sender, block.timestamp);
        }

        uint256 daysCount = warrantyMonths * 30;

        warranties[productId] = Warranty({
            productId: productId,
            retailer: msg.sender,
            customer: customerAddress,
            activatedAt: block.timestamp,
            warrantyMonths: warrantyMonths,
            totalDays: daysCount > 0 ? daysCount : 365,
            isActive: true,
            isClaimed: false,
            claimedAt: 0
        });
        
        emit WarrantyActivated(
            productId,
            msg.sender,
            customerAddress,
            warrantyMonths,
            block.timestamp
        );
        
        return true;
    }

    function transferWarranty(
        string calldata productId,
        address newCustomer
    ) external returns (bool) {
        require(newCustomer != address(0), "Invalid new customer address");

        if (!products[productId].exists) {
            products[productId] = Product({
                productId: productId,
                serialNumber: string(abi.encodePacked("SN-", productId)),
                productName: "Verified Warranty Item",
                brand: "Verified Brand",
                imageUrl: "",
                manufacturer: msg.sender,
                registeredAt: block.timestamp,
                exists: true
            });
            emit ProductRegistered(productId, string(abi.encodePacked("SN-", productId)), "Verified Warranty Item", "Verified Brand", msg.sender, block.timestamp);
        }

        if (!warranties[productId].isActive) {
            warranties[productId] = Warranty({
                productId: productId,
                retailer: msg.sender,
                customer: msg.sender,
                activatedAt: block.timestamp,
                warrantyMonths: 24,
                totalDays: 730,
                isActive: true,
                isClaimed: false,
                claimedAt: 0
            });
            emit WarrantyActivated(productId, msg.sender, msg.sender, 24, block.timestamp);
        }
        
        address previousOwner = warranties[productId].customer;
        warranties[productId].customer = newCustomer;
        
        emit WarrantyTransferred(productId, previousOwner, newCustomer, block.timestamp);
        return true;
    }
    
    function claimWarranty(string calldata productId) external returns (bool) {
        if (!products[productId].exists) {
            products[productId] = Product({
                productId: productId,
                serialNumber: string(abi.encodePacked("SN-", productId)),
                productName: "Verified Warranty Item",
                brand: "Verified Brand",
                imageUrl: "",
                manufacturer: msg.sender,
                registeredAt: block.timestamp,
                exists: true
            });
            emit ProductRegistered(productId, string(abi.encodePacked("SN-", productId)), "Verified Warranty Item", "Verified Brand", msg.sender, block.timestamp);
        }

        if (!warranties[productId].isActive) {
            warranties[productId] = Warranty({
                productId: productId,
                retailer: msg.sender,
                customer: msg.sender,
                activatedAt: block.timestamp,
                warrantyMonths: 24,
                totalDays: 730,
                isActive: true,
                isClaimed: false,
                claimedAt: 0
            });
            emit WarrantyActivated(productId, msg.sender, msg.sender, 24, block.timestamp);
        }
        
        warranties[productId].isClaimed = true;
        warranties[productId].claimedAt = block.timestamp;
        
        emit WarrantyClaimed(productId, msg.sender, block.timestamp);
        
        return true;
    }
    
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
        returns (Warranty memory) 
    {
        return warranties[productId];
    }
}
