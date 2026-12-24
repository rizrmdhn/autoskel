import { AutoSkeleton, SHADCN_THEME, SkeletonRepeat } from '@rizrmdhn/autoskel-web';

interface Product {
  id: string;
  name: string;
  description: string;
  price: string;
}

const products: Product[] = [
  { id: '1', name: 'Mechanical Keyboard', description: 'Compact layout with tactile switches.', price: '$149' },
  { id: '2', name: 'Studio Headphones', description: 'Flat response, made for long sessions.', price: '$219' },
  { id: '3', name: 'USB-C Docking Hub', description: 'Two 4K displays and 100W charging.', price: '$89' },
];

// Sample data of a realistic length, so the skeleton gets the right size
const sampleProduct: Product = {
  id: 'sample',
  name: 'Product name here',
  description: 'A short description of the product.',
  price: '$000',
};

function ProductCard({ product }: { product: Product }) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-card-foreground">
      <div className="grid size-10 place-items-center rounded-full bg-primary font-semibold text-primary-foreground">
        {product.name[0]}
      </div>
      <div>
        <h3 className="font-semibold">{product.name}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{product.description}</p>
      </div>
      <div className="mt-auto flex items-center justify-between">
        <span className="font-semibold">{product.price}</span>
        <button type="button" className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground">
          Buy
        </button>
      </div>
    </article>
  );
}

export default function ProductList({ loading }: { loading: boolean }) {
  return (
    <AutoSkeleton loading={loading} theme={SHADCN_THEME}>
      <div className="grid gap-4 @md:grid-cols-2 @2xl:grid-cols-3">
        <SkeletonRepeat count={3} template={<ProductCard product={sampleProduct} />}>
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </SkeletonRepeat>
      </div>
    </AutoSkeleton>
  );
}
