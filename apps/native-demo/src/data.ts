export interface Product {
  id: number;
  title: string;
  description: string;
  price: string;
}

export const PRODUCTS: Product[] = [
  {
    id: 1,
    title: 'Mechanical Keyboard 75%',
    description: 'Compact gasket-mount layout with tactile switches and tri-mode wireless.',
    price: '$149',
  },
  {
    id: 2,
    title: 'Studio Headphones',
    description: 'Flat response tuned for editing, with memory foam earpads for all-day comfort.',
    price: '$219',
  },
  {
    id: 3,
    title: 'USB-C 4K Docking Hub',
    description: 'Dual HDMI output, 100W power delivery and a fast card reader.',
    price: '$89',
  },
];
