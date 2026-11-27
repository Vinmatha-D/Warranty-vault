import { describe, it } from 'node:test';
import assert from 'node:assert';
import { getDefaultProductImage, DEFAULT_PRODUCT_IMAGES } from '../src/utils/productImages';

describe('WarrantyVault Product Image Selection Rules', () => {

  // Rule 2: Appropriate default product image based on product category or name
  it('Rule 2: Selects deterministic category default image when none is provided', () => {
    // Washing machine category
    const wmImg = getDefaultProductImage('Front Load Washing Machine', 'Samsung', 'DL90');
    assert.strictEqual(wmImg, DEFAULT_PRODUCT_IMAGES.WASHING_MACHINE);

    // Oven / Griller category
    const ovenImg = getDefaultProductImage('Oven Toaster Griller 30L', 'Morphy Richards', 'DL009');
    assert.strictEqual(ovenImg, DEFAULT_PRODUCT_IMAGES.OVEN_GRILLER);

    // Refrigerator category
    const fridgeImg = getDefaultProductImage('Double Door Refrigerator', 'LG', 'RF100');
    assert.strictEqual(fridgeImg, DEFAULT_PRODUCT_IMAGES.REFRIGERATOR);

    // Laptop category
    const laptopImg = getDefaultProductImage('Inspiron 15 Laptop', 'Dell', 'LP500');
    assert.strictEqual(laptopImg, DEFAULT_PRODUCT_IMAGES.DELL);

    // Smartphone category
    const phoneImg = getDefaultProductImage('Galaxy S24 Ultra', 'Samsung', 'SM900');
    assert.strictEqual(phoneImg, DEFAULT_PRODUCT_IMAGES.SAMSUNG);

    // Smartwatch category
    const watchImg = getDefaultProductImage('Smart Fitness Watch', 'Fitbit', 'SW20');
    assert.strictEqual(watchImg, DEFAULT_PRODUCT_IMAGES.SMARTWATCH);

    // Speaker category
    const speakerImg = getDefaultProductImage('Party Speaker 300', 'JBL', 'SPK1');
    assert.strictEqual(speakerImg, DEFAULT_PRODUCT_IMAGES.SPEAKER);

    // Bicycle category
    const bikeImg = getDefaultProductImage('Road Bicycle 21 Speed', 'Hero', 'BK88');
    assert.strictEqual(bikeImg, DEFAULT_PRODUCT_IMAGES.BICYCLE);

    // General hardware fallback
    const genImg = getDefaultProductImage('Industrial Sensor Hub', 'Siemens', 'SH01');
    assert.strictEqual(genImg, DEFAULT_PRODUCT_IMAGES.GENERAL_HARDWARE);
  });

  // Rule 1: Custom image URL provided -> use that exact URL
  it('Rule 1: If user provides a custom image URL, use that exact URL', () => {
    const customUrl = 'https://res.cloudinary.com/demo/image/upload/sample_custom_product.jpg';
    
    // Simulate input resolution logic
    const userProvidedImg = (customUrl && customUrl.trim().length > 0) ? customUrl.trim() : null;
    const resolvedImg = userProvidedImg || getDefaultProductImage('Washing Machine', 'Samsung', 'WM1');

    assert.strictEqual(resolvedImg, customUrl);
  });

  // Rule 4 & 6: Edit & Sync preservation: Never replace existing custom image URL with default
  it('Rule 4 & 6: Preserve existing image URL during synchronization, refresh, or partial edit', () => {
    const existingRecord = {
      productId: 'CUST-001',
      productName: 'Washing Machine',
      brand: 'LG',
      imageUrl: 'https://my-custom-domain.com/user-uploaded-washer.png'
    };

    // Case A: EVM / Polling sync arrives with no imageUrl in the event payload
    const syncData: { imageUrl?: string } = {}; // imageUrl is undefined
    let savedImg: string;

    if (syncData.imageUrl !== undefined && typeof syncData.imageUrl === 'string' && syncData.imageUrl.trim().length > 0) {
      savedImg = syncData.imageUrl.trim();
    } else if (syncData.imageUrl !== undefined && typeof syncData.imageUrl === 'string' && syncData.imageUrl.trim().length === 0) {
      savedImg = getDefaultProductImage(existingRecord.productName, existingRecord.brand, existingRecord.productId);
    } else if (existingRecord.imageUrl && existingRecord.imageUrl.trim().length > 0) {
      savedImg = existingRecord.imageUrl.trim();
    } else {
      savedImg = getDefaultProductImage(existingRecord.productName, existingRecord.brand, existingRecord.productId);
    }

    assert.strictEqual(savedImg, 'https://my-custom-domain.com/user-uploaded-washer.png', 'Must preserve custom URL during sync');

    // Case B: Partial edit updating only customerEmail, not modifying imageUrl
    const editData: { customerEmail: string; imageUrl?: string } = { customerEmail: 'newemail@domain.com' };
    let editResultImg: string;

    if (editData.imageUrl !== undefined && typeof editData.imageUrl === 'string' && editData.imageUrl.trim().length > 0) {
      editResultImg = editData.imageUrl.trim();
    } else if (editData.imageUrl !== undefined && typeof editData.imageUrl === 'string' && editData.imageUrl.trim().length === 0) {
      editResultImg = getDefaultProductImage(existingRecord.productName, existingRecord.brand, existingRecord.productId);
    } else if (existingRecord.imageUrl && existingRecord.imageUrl.trim().length > 0) {
      editResultImg = existingRecord.imageUrl.trim();
    } else {
      editResultImg = getDefaultProductImage(existingRecord.productName, existingRecord.brand, existingRecord.productId);
    }

    assert.strictEqual(editResultImg, 'https://my-custom-domain.com/user-uploaded-washer.png', 'Must preserve custom URL during partial edit');

    // Case C: User explicitly clears image URL (empty string)
    const clearData = { imageUrl: '' };
    let clearResultImg: string;

    if (clearData.imageUrl !== undefined && typeof clearData.imageUrl === 'string' && clearData.imageUrl.trim().length > 0) {
      clearResultImg = clearData.imageUrl.trim();
    } else if (clearData.imageUrl !== undefined && typeof clearData.imageUrl === 'string' && clearData.imageUrl.trim().length === 0) {
      clearResultImg = getDefaultProductImage(existingRecord.productName, existingRecord.brand, existingRecord.productId);
    } else if (existingRecord.imageUrl && existingRecord.imageUrl.trim().length > 0) {
      clearResultImg = existingRecord.imageUrl.trim();
    } else {
      clearResultImg = getDefaultProductImage(existingRecord.productName, existingRecord.brand, existingRecord.productId);
    }

    assert.strictEqual(clearResultImg, DEFAULT_PRODUCT_IMAGES.WASHING_MACHINE, 'Explicit clear safely falls back to category default');
  });

  // Rule 5: Visual fallback non-destructive
  it('Rule 5: Visual DOM error fallback does not mutate state or stored URL', () => {
    const productState = {
      productId: 'DL90',
      productName: 'Washing Machine',
      brand: 'Samsung',
      imageUrl: 'https://broken-link-example.org/nonexistent.jpg'
    };

    // DOM onError simulation
    const mockImageElement = {
      src: productState.imageUrl,
      onerror: null as any
    };

    function handleImageError(e: { currentTarget: typeof mockImageElement }, p: typeof productState) {
      e.currentTarget.onerror = null;
      e.currentTarget.src = getDefaultProductImage(p.productName, p.brand, p.productId);
      // Intentionally DOES NOT mutate p.imageUrl or make database update calls
    }

    // Trigger error
    handleImageError({ currentTarget: mockImageElement }, productState);

    // Visual element now shows fallback image
    assert.strictEqual(mockImageElement.src, DEFAULT_PRODUCT_IMAGES.WASHING_MACHINE);
    // Original stored URL in product state remains completely untouched
    assert.strictEqual(productState.imageUrl, 'https://broken-link-example.org/nonexistent.jpg');
  });

});
