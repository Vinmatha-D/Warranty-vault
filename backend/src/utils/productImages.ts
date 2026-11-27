/**
 * Smart Product Photo Resolver Utility
 *
 * Implements deterministic category-based default image selection for products
 * when no custom image URL is provided by the user.
 */

export const DEFAULT_PRODUCT_IMAGES: Record<string, string> = {
  WASHING_MACHINE: 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?q=80&w=800&auto=format&fit=crop',
  OVEN_GRILLER: 'https://images.unsplash.com/photo-1585659722983-3a675dabf23d?q=80&w=800&auto=format&fit=crop',
  REFRIGERATOR: 'https://images.unsplash.com/photo-1584992236310-6edddc08acff?q=80&w=800&auto=format&fit=crop',
  TELEVISION: 'https://images.unsplash.com/photo-1593784991095-a205069470b6?q=80&w=800&auto=format&fit=crop',
  LAPTOP: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=800&auto=format&fit=crop',
  DELL: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?q=80&w=800&auto=format&fit=crop',
  SMARTPHONE: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?q=80&w=800&auto=format&fit=crop',
  SAMSUNG: 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?q=80&w=800&auto=format&fit=crop',
  SPEAKER: 'https://images.unsplash.com/photo-1545454675-3531b543be5d?q=80&w=800&auto=format&fit=crop',
  HEADPHONES: 'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?q=80&w=800&auto=format&fit=crop',
  BICYCLE: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?q=80&w=800&auto=format&fit=crop',
  SMARTWATCH: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?q=80&w=800&auto=format&fit=crop',
  CAMERA: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?q=80&w=800&auto=format&fit=crop',
  GENERAL_HARDWARE: 'https://images.unsplash.com/photo-1526738549149-8e07eca6c147?q=80&w=800&auto=format&fit=crop'
};

export function getDefaultProductImage(productName = '', brand = '', productId = ''): string {
  const str = `${productName} ${brand} ${productId}`.toLowerCase();

  if (str.includes('washing') || str.includes('machine') || str.includes('washer')) {
    return DEFAULT_PRODUCT_IMAGES.WASHING_MACHINE;
  }
  if (str.includes('oven') || str.includes('toaster') || str.includes('griller') || str.includes('otg') || str.includes('stove') || str.includes('microwave')) {
    return DEFAULT_PRODUCT_IMAGES.OVEN_GRILLER;
  }
  if (str.includes('refrigerator') || str.includes('fridge') || str.includes('freezer')) {
    return DEFAULT_PRODUCT_IMAGES.REFRIGERATOR;
  }
  if (str.includes('speaker') || str.includes('jbl') || str.includes('roar') || str.includes('sound') || str.includes('audio') || str.includes('soundbar')) {
    return DEFAULT_PRODUCT_IMAGES.SPEAKER;
  }
  if (str.includes('airpod') || str.includes('earphone') || str.includes('headphone') || str.includes('earbud') || str.includes('headset')) {
    return DEFAULT_PRODUCT_IMAGES.HEADPHONES;
  }
  if (str.includes('bike') || str.includes('bicycle') || str.includes('jupiter') || str.includes('scooter') || str.includes('motorcycle')) {
    return DEFAULT_PRODUCT_IMAGES.BICYCLE;
  }
  if (str.includes('watch') || str.includes('smartwatch')) {
    return DEFAULT_PRODUCT_IMAGES.SMARTWATCH;
  }
  if (str.includes('camera') || str.includes('dslr')) {
    return DEFAULT_PRODUCT_IMAGES.CAMERA;
  }
  if (str.includes('dell') || str.includes('inspiron')) {
    return DEFAULT_PRODUCT_IMAGES.DELL;
  }
  if (str.includes('samsung') || str.includes('galaxy') || str.includes('s24')) {
    return DEFAULT_PRODUCT_IMAGES.SAMSUNG;
  }
  if (str.includes('macbook') || str.includes('laptop') || str.includes('hp') || str.includes('notebook') || str.includes('thinkpad')) {
    return DEFAULT_PRODUCT_IMAGES.LAPTOP;
  }
  if (str.includes('iphone') || str.includes('apple phone') || str.includes('redmi') || str.includes('oneplus') || str.includes('mobile') || str.includes('phone')) {
    return DEFAULT_PRODUCT_IMAGES.SMARTPHONE;
  }
  if (str.includes('tv') || str.includes('bravia') || str.includes('television') || str.includes('oled') || str.includes('display') || str.includes('screen')) {
    return DEFAULT_PRODUCT_IMAGES.TELEVISION;
  }

  return DEFAULT_PRODUCT_IMAGES.GENERAL_HARDWARE;
}
