"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  CircleUserRound,
  CreditCard,
  Eye,
  EyeOff,
  Filter,
  Heart,
  Lock,
  LogOut,
  Menu,
  Minus,
  Music2,
  PackageCheck,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { supabaseBrowser, supabaseImplicit } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { formatPeso, type Product, type StoreSettings } from "@/lib/types";
import "./storefront.css";
import "./storefront-polish.css";

type Page =
  | "home"
  | "browse"
  | "product"
  | "cart"
  | "checkout"
  | "pay"
  | "account";
type PayTarget = {
  id: string;
  total: number;
  method: string;
  dueAt: string | null;
};
type CartLine = { product: Product; qty: number };
type StoreUser = { id: string; email: string } | null;
type PurchasedItem = { product: Product; date: string };

const MAX_QTY = 10;
const GROUPS = [
  { name: "Strings", icon: "S" },
  { name: "Guitars", icon: "G" },
  { name: "Violins", icon: "V" },
  { name: "Keyboards", icon: "K" },
  { name: "Amps & Effects", icon: "A" },
  { name: "Accessories", icon: "+" },
  { name: "Ukuleles", icon: "U" },
];

const Catalog = createContext<{
  products: Product[];
  byId: Map<string, Product>;
  settings: StoreSettings;
}>({
  products: [],
  byId: new Map(),
  settings: {
    freeShippingMin: 5000,
    shippingFee: 250,
    storeName: "SZKC",
    paymentWindowMinutes: 30,
  },
});
const useCatalog = () => useContext(Catalog);

const shippingFor = (subtotal: number, settings: StoreSettings) =>
  subtotal >= settings.freeShippingMin ? 0 : settings.shippingFee;

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
  });

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="brand-mark">
      <span className="brand-symbol">
        <Music2 size={compact ? 16 : 19} />
      </span>
      {!compact && (
        <span>
          <strong>SZKC</strong>
          <small>Music Store</small>
        </span>
      )}
    </div>
  );
}

function Button({
  children,
  kind = "primary",
  onClick,
  disabled,
  className = "",
}: {
  children: React.ReactNode;
  kind?: "primary" | "secondary" | "ghost";
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      className={`store-button ${kind} ${className}`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function Rating({ value, reviews }: { value: number; reviews?: number }) {
  // Hide the rating until the product has at least one review.
  if (reviews === 0) return null;
  return (
    <span className="rating">
      <Star size={13} fill="currentColor" /> {value}
      {reviews !== undefined && <small>({reviews})</small>}
    </span>
  );
}

function ProductVisual({
  product,
  large = false,
}: {
  product: Product;
  large?: boolean;
}) {
  const glyph = product.type.includes("String")
    ? "STRINGS"
    : product.category === "Keyboards"
      ? "KEYS"
      : product.category === "Accessories"
        ? "GEAR"
        : product.type.toUpperCase();
  const [failed, setFailed] = useState(false);
  const noImage = !product.imageUrl || failed;
  return (
    <div
      className={`product-visual ${large ? "large" : ""}`}
      style={{ "--product-color": product.color } as React.CSSProperties}
    >
      {noImage ? (
        <>
          <span className="visual-brand">{product.brand}</span>
          <Music2 className="visual-icon" />
          <span className="visual-model">{product.model}</span>
          <small>{glyph}</small>
        </>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="visual-photo"
          src={product.imageUrl}
          alt={`${product.brand} ${product.name}`}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

function ProductCard({
  product,
  onOpen,
  onAdd,
  wished,
  onWish,
}: {
  product: Product;
  onOpen: () => void;
  onAdd: () => void;
  wished: boolean;
  onWish: () => void;
}) {
  const soldOut = product.stock === 0;
  const [added, setAdded] = useState(false);
  const lowStock = product.stock > 0 && product.stock <= 5;
  return (
    <article
      className={`product-card ${soldOut ? "is-sold-out" : ""}`}
      onClick={onOpen}
    >
      <div className="card-media">
        <ProductVisual product={product} />
        {product.badge && (
          <span className={`product-badge ${product.badge.toLowerCase()}`}>
            {product.badge}
          </span>
        )}
        {soldOut && <span className="stock-badge">Out of stock</span>}
        {lowStock && !product.badge && (
          <span className="stock-badge low">Only {product.stock} left</span>
        )}
        <button
          className={`wish-button ${wished ? "active" : ""}`}
          onClick={(event) => {
            event.stopPropagation();
            onWish();
          }}
          aria-label="Save to wishlist"
        >
          <Heart size={16} fill={wished ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="card-copy">
        <div className="card-brand">{product.brand}</div>
        <h3>{product.name}</h3>
        <div className="card-rating">
          <Rating value={product.rating} reviews={product.reviews} />
        </div>
        <div className="card-footer">
          <strong>{formatPeso(product.price)}</strong>
          <button
            disabled={soldOut}
            className={added ? "added" : ""}
            onClick={(event) => {
              event.stopPropagation();
              onAdd();
              setAdded(true);
              window.setTimeout(() => setAdded(false), 1200);
            }}
            aria-label={`Add ${product.name} to cart`}
          >
            {soldOut ? (
              "Sold out"
            ) : added ? (
              <Check size={16} />
            ) : (
              <ShoppingBag size={16} />
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

function ProductRow({
  title,
  subtitle,
  products,
  onOpen,
  onAdd,
  wishlist,
  toggleWish,
  onViewAll,
}: {
  title: string;
  subtitle?: string;
  products: Product[];
  onOpen: (product: Product) => void;
  onAdd: (product: Product) => void;
  wishlist: string[];
  toggleWish: (id: string) => void;
  onViewAll?: () => void;
}) {
  if (!products.length) return null;
  return (
    <section className="section-block">
      <div className="section-heading">
        <div>
          <span className="eyebrow">{subtitle}</span>
          <h2>{title}</h2>
        </div>
        {onViewAll && (
          <button className="text-action" onClick={onViewAll}>
            View all <ArrowRight size={15} />
          </button>
        )}
      </div>
      <div className="product-grid">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onOpen={() => onOpen(product)}
            onAdd={() => onAdd(product)}
            wished={wishlist.includes(product.id)}
            onWish={() => toggleWish(product.id)}
          />
        ))}
      </div>
    </section>
  );
}

function RecentPurchasesStrip({
  items,
  onOpen,
  onAdd,
}: {
  items: PurchasedItem[];
  onOpen: (product: Product) => void;
  onAdd: (product: Product) => void;
}) {
  if (!items.length) return null;
  return (
    <section className="recent-strip">
      <div className="recent-intro">
        <span className="eyebrow light">From your history</span>
        <h2>Recent purchases</h2>
        <p>
          Your latest instruments, ready for a second look or the right
          replacement parts.
        </p>
      </div>
      <div className="recent-items">
        {items.map(({ product, date }) => (
          <article className="recent-item" key={product.id}>
            <button className="recent-visual" onClick={() => onOpen(product)}>
              <ProductVisual product={product} />
            </button>
            <div>
              <small>{longDate(date)}</small>
              <strong>
                {product.brand} {product.model}
              </strong>
              <span>{product.type}</span>
            </div>
            <button
              className="buy-again"
              onClick={() => onAdd(product)}
              disabled={!product.stock}
            >
              {product.stock ? "Buy again" : "Sold out"}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function Home({
  browse,
  openProduct,
  add,
  wishlist,
  toggleWish,
  recent,
}: {
  browse: (category?: string) => void;
  openProduct: (product: Product) => void;
  add: (product: Product) => void;
  wishlist: string[];
  toggleWish: (id: string) => void;
  recent: PurchasedItem[];
}) {
  const { products } = useCatalog();
  const groups = GROUPS.map((group) => ({
    ...group,
    detail: Array.from(
      new Set(
        products.filter((p) => p.category === group.name).map((p) => p.brand),
      ),
    )
      .slice(0, 6)
      .join(" · "),
    count: products.filter((p) => p.category === group.name).length,
  })).filter((group) => group.count > 0);
  return (
    <>
      <section className="hero">
        <img
          src="/store-hero.png"
          alt="A warm music room with guitar, violin and keyboard"
        />
        <div className="hero-shade" />
        <div className="hero-content">
          <span className="hero-kicker">
            <Sparkles size={14} /> Find your sound
          </span>
          <h1>
            Made for the music
            <br />
            you’re becoming.
          </h1>
          <p>
            Instruments, strings and stage-ready gear—selected for Filipino
            musicians at every level.
          </p>
          <div className="hero-actions">
            <Button onClick={() => browse()}>
              Shop instruments <ArrowRight size={16} />
            </Button>
            <Button kind="secondary" onClick={() => browse("Strings")}>
              Explore strings
            </Button>
          </div>
          <div className="hero-proof">
            <span>
              <Truck size={16} /> Nationwide delivery
            </span>
            <span>
              <ShieldCheck size={16} /> Authentic products
            </span>
          </div>
        </div>
      </section>

      <section className="category-section store-container">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Shop your setup</span>
            <h2>Browse by category</h2>
          </div>
          <button className="text-action" onClick={() => browse()}>
            Browse everything <ArrowRight size={15} />
          </button>
        </div>
        <div className="category-grid">
          {groups.map((group) => (
            <button
              key={group.name}
              className="category-tile"
              onClick={() => browse(group.name)}
            >
              <span>{group.icon}</span>
              <strong>{group.name}</strong>
              <small>{group.detail}</small>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      </section>

      <div className="store-container">
        <ProductRow
          title="Players’ favorites"
          subtitle="Featured products"
          products={products.slice(0, 8)}
          onOpen={openProduct}
          onAdd={add}
          wishlist={wishlist}
          toggleWish={toggleWish}
        />
      </div>
      <RecentPurchasesStrip items={recent} onOpen={openProduct} onAdd={add} />
      <div className="store-container">
        <ProductRow
          title="Small upgrades. Better playing."
          subtitle="Parts & accessories"
          products={products
            .filter((product) => product.category === "Accessories")
            .slice(0, 4)}
          onOpen={openProduct}
          onAdd={add}
          wishlist={wishlist}
          toggleWish={toggleWish}
        />
      </div>
    </>
  );
}

function Browse({
  initialCategory,
  openProduct,
  add,
  wishlist,
  toggleWish,
}: {
  initialCategory: string;
  openProduct: (product: Product) => void;
  add: (product: Product) => void;
  wishlist: string[];
  toggleWish: (id: string) => void;
}) {
  const { products } = useCatalog();
  const maxPrice = Math.max(
    1000,
    Math.ceil(Math.max(0, ...products.map((p) => p.price)) / 500) * 500,
  );
  const [category, setCategory] = useState(initialCategory || "All");
  const [brand, setBrand] = useState("All");
  const [stockOnly, setStockOnly] = useState(false);
  const [rating, setRating] = useState(false);
  const [price, setPrice] = useState(maxPrice);
  const [sort, setSort] = useState("Featured");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const brands = [
    "All",
    ...Array.from(new Set(products.map((item) => item.brand))).sort(),
  ];
  const categories = [
    "All",
    ...GROUPS.map((g) => g.name).filter((name) =>
      products.some((p) => p.category === name),
    ),
  ];
  const filtered = useMemo(() => {
    const items = products.filter(
      (item) =>
        (category === "All" || item.category === category) &&
        (brand === "All" || item.brand === brand) &&
        item.price <= price &&
        (!stockOnly || item.stock > 0) &&
        (!rating || (item.reviews > 0 && item.rating >= 4.8)),
    );
    return [...items].sort((a, b) =>
      sort === "Price: Low to high"
        ? a.price - b.price
        : sort === "Price: High to low"
          ? b.price - a.price
          : sort === "Top rated"
            ? (b.reviews > 0 ? b.rating : 0) - (a.reviews > 0 ? a.rating : 0)
            : 0,
    );
  }, [products, brand, category, price, rating, sort, stockOnly]);
  return (
    <div className="browse-page store-container">
      <div className="browse-title">
        <span className="eyebrow">The SZKC collection</span>
        <h1>{category === "All" ? "All instruments & gear" : category}</h1>
        <p>
          Authentic gear from trusted brands, selected for practice rooms,
          stages and studios.
        </p>
      </div>
      <div className="mobile-filter-bar">
        <Button kind="secondary" onClick={() => setFiltersOpen(!filtersOpen)}>
          <Filter size={15} /> Filters
        </Button>
        <span>{filtered.length} products</span>
      </div>
      <div className="browse-layout">
        <aside className={`filters ${filtersOpen ? "open" : ""}`}>
          <div className="filter-title">
            <strong>Filters</strong>
            <SlidersHorizontal size={16} />
          </div>
          <label>
            Category
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              {categories.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            Brand
            <select
              value={brand}
              onChange={(event) => setBrand(event.target.value)}
            >
              {brands.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            Maximum price <strong>{formatPeso(price)}</strong>
            <input
              type="range"
              min="500"
              max={maxPrice}
              step="500"
              value={price}
              onChange={(event) => setPrice(Number(event.target.value))}
            />
          </label>
          <label className="check-line">
            <input
              type="checkbox"
              checked={stockOnly}
              onChange={(event) => setStockOnly(event.target.checked)}
            />
            <span>In stock only</span>
          </label>
          <label className="check-line">
            <input
              type="checkbox"
              checked={rating}
              onChange={(event) => setRating(event.target.checked)}
            />
            <span>4.8 stars & above</span>
          </label>
          <button
            className="clear-filters"
            onClick={() => {
              setCategory("All");
              setBrand("All");
              setStockOnly(false);
              setRating(false);
              setPrice(maxPrice);
            }}
          >
            Clear all filters
          </button>
        </aside>
        <div className="browse-results">
          <div className="results-toolbar">
            <span>{filtered.length} products</span>
            <label>
              Sort by{" "}
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              >
                {[
                  "Featured",
                  "Price: Low to high",
                  "Price: High to low",
                  "Top rated",
                ].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="product-grid browse-grid">
            {filtered.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpen={() => openProduct(product)}
                onAdd={() => add(product)}
                wished={wishlist.includes(product.id)}
                onWish={() => toggleWish(product.id)}
              />
            ))}
          </div>
          {filtered.length === 0 && (
            <div className="empty-state">
              <Search size={28} />
              <h3>No products match</h3>
              <p>Try widening the price range or clearing a filter.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ProductPage({
  product,
  goBack,
  add,
  openProduct,
  wishlist,
  toggleWish,
}: {
  product: Product;
  goBack: () => void;
  add: (product: Product) => void;
  openProduct: (product: Product) => void;
  wishlist: string[];
  toggleWish: (id: string) => void;
}) {
  const { byId } = useCatalog();
  const related = product.compatible
    .map((id) => byId.get(id))
    .filter(Boolean) as Product[];
  return (
    <div className="product-page store-container">
      <button className="back-link" onClick={goBack}>
        <ArrowLeft size={15} /> Back to products
      </button>
      <div className="product-detail">
        <div className="gallery">
          <div className="gallery-main">
            <ProductVisual product={product} large />
          </div>
        </div>
        <div className="product-info">
          <span className="brand-pill">{product.brand}</span>
          <h1>{product.name}</h1>
          <div className="detail-rating">
            {product.reviews > 0 && (
              <>
                <Rating value={product.rating} reviews={product.reviews} />
                <span>•</span>
              </>
            )}
            <span>
              {product.stock
                ? product.stock <= 5
                  ? `Only ${product.stock} left`
                  : `${product.stock} in stock`
                : "Currently unavailable"}
            </span>
          </div>
          <div className="detail-price">
            {formatPeso(product.price)}{" "}
            {product.badge === "Sale" && (
              <del>{formatPeso(Math.round(product.price * 1.12))}</del>
            )}
          </div>
          <p>{product.description}</p>
          <div className="purchase-box">
            <Button onClick={() => add(product)} disabled={!product.stock}>
              <ShoppingBag size={17} />{" "}
              {product.stock ? "Add to cart" : "Out of stock"}
            </Button>
            <Button kind="secondary" onClick={() => toggleWish(product.id)}>
              <Heart
                size={17}
                fill={wishlist.includes(product.id) ? "currentColor" : "none"}
              />{" "}
              {wishlist.includes(product.id) ? "Saved" : "Save"}
            </Button>
          </div>
          <div className="service-grid">
            <span>
              <Truck size={18} />
              <strong>Fast local shipping</strong>
              <small>Metro Manila in 1–3 days</small>
            </span>
            <span>
              <ShieldCheck size={18} />
              <strong>Authenticity guaranteed</strong>
              <small>Authorized supply partners</small>
            </span>
          </div>
          <div className="specs">
            <h3>Specifications</h3>
            {product.specs.map((spec) => (
              <span key={spec}>
                <Check size={14} /> {spec}
              </span>
            ))}
          </div>
          <div className="compatibility">
            <h3>Compatibility</h3>
            <p>
              Selected to work beautifully with {product.brand} {product.model}{" "}
              and similar setups. Ask our team if you need help confirming fit.
            </p>
          </div>
        </div>
      </div>
      <ProductRow
        title={
          product.category === "Accessories"
            ? "Customers also bought"
            : "Compatible parts & accessories"
        }
        subtitle="Complete your setup"
        products={related}
        onOpen={openProduct}
        onAdd={add}
        wishlist={wishlist}
        toggleWish={toggleWish}
      />
    </div>
  );
}

function ShippingProgress({ subtotal }: { subtotal: number }) {
  const { settings } = useCatalog();
  if (settings.freeShippingMin <= 0) return null;
  const remaining = settings.freeShippingMin - subtotal;
  const pct = Math.min(
    100,
    Math.round((subtotal / settings.freeShippingMin) * 100),
  );
  return (
    <div className={`ship-progress ${remaining <= 0 ? "done" : ""}`}>
      <p>
        {remaining <= 0 ? (
          <>
            <Check size={13} /> You’ve unlocked free shipping
          </>
        ) : (
          <>
            Add <strong>{formatPeso(remaining)}</strong> more for free shipping
          </>
        )}
      </p>
      <div
        className="ship-bar"
        role="progressbar"
        aria-label="Progress to free shipping"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <i style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function CheckoutSteps({ step }: { step: 1 | 2 | 3 | 4 }) {
  const steps = ["Cart", "Details", "Payment", "Done"];
  return (
    <ol className="checkout-steps" aria-label="Checkout progress">
      {steps.map((label, index) => (
        <li
          key={label}
          className={
            index + 1 < step ? "done" : index + 1 === step ? "current" : ""
          }
          aria-current={index + 1 === step ? "step" : undefined}
        >
          <span>{index + 1 < step ? <Check size={12} /> : index + 1}</span>
          {label}
        </li>
      ))}
    </ol>
  );
}

function Cart({
  cart,
  update,
  remove,
  checkout,
  browse,
  openProduct,
  add,
  recent,
  signedIn,
}: {
  signedIn: boolean;
  cart: CartLine[];
  update: (id: string, qty: number) => void;
  remove: (id: string) => void;
  checkout: () => void;
  browse: () => void;
  openProduct: (product: Product) => void;
  add: (product: Product) => void;
  recent: PurchasedItem[];
}) {
  const { settings } = useCatalog();
  const subtotal = cart.reduce(
    (sum, line) => sum + line.product.price * line.qty,
    0,
  );
  const shipping = shippingFor(subtotal, settings);
  return (
    <div className="cart-page store-container">
      {cart.length > 0 && <CheckoutSteps step={1} />}
      <div className="browse-title">
        <span className="eyebrow">Your selection</span>
        <h1>Shopping cart</h1>
        <p>
          {cart.length
            ? `${cart.reduce((sum, line) => sum + line.qty, 0)} items ready for checkout`
            : "Your cart is ready for a new sound."}
        </p>
      </div>
      {!cart.length ? (
        <div className="empty-cart">
          <ShoppingBag size={38} />
          <h2>Your cart is empty</h2>
          <p>Explore our instruments, strings and accessories.</p>
          <Button onClick={browse}>Start shopping</Button>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-lines">
            {cart.map(({ product, qty }) => (
              <article className="cart-line" key={product.id}>
                <button onClick={() => openProduct(product)}>
                  <ProductVisual product={product} />
                </button>
                <div className="line-copy">
                  <small>{product.brand}</small>
                  <strong>{product.name}</strong>
                  <span>{product.type}</span>
                  <button onClick={() => remove(product.id)}>
                    <Trash2 size={13} /> Remove
                  </button>
                </div>
                <div className="quantity">
                  <button
                    onClick={() => update(product.id, qty - 1)}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={13} />
                  </button>
                  <span>{qty}</span>
                  <button
                    onClick={() => update(product.id, qty + 1)}
                    disabled={qty >= Math.min(MAX_QTY, product.stock)}
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
                <strong className="line-price">
                  {formatPeso(product.price * qty)}
                </strong>
              </article>
            ))}
          </div>
          <aside className="order-summary">
            <h2>Order summary</h2>
            <ShippingProgress subtotal={subtotal} />
            <span>
              <small>Subtotal</small>
              <strong>{formatPeso(subtotal)}</strong>
            </span>
            <span>
              <small>Shipping</small>
              <strong>{shipping === 0 ? "Free" : formatPeso(shipping)}</strong>
            </span>
            <span>
              <small>Estimated VAT</small>
              <strong>Included</strong>
            </span>
            <div className="summary-total">
              <small>Total</small>
              <strong>{formatPeso(subtotal + shipping)}</strong>
            </div>
            <Button onClick={checkout}>
              {signedIn ? (
                <>
                  Proceed to checkout <ArrowRight size={16} />
                </>
              ) : (
                <>
                  <Lock size={15} /> Sign in to check out
                </>
              )}
            </Button>
            <p>
              <ShieldCheck size={14} />{" "}
              {signedIn
                ? "Secure checkout • GCash, cards & cash on delivery"
                : "You’ll sign in or create an account first — your cart is saved"}
            </p>
          </aside>
        </div>
      )}
      <RecentPurchasesStrip items={recent} onOpen={openProduct} onAdd={add} />
    </div>
  );
}

/** Customer-friendly text for Supabase Auth failures; the raw code is appended in development to help debugging. */
function authMessage(
  error: { code?: string; message?: string; status?: number },
  mode: "in" | "up",
) {
  console.error("[auth]", mode, error.status, error.code, error.message);
  const hint =
    process.env.NODE_ENV !== "production" && error.code
      ? ` (${error.code})`
      : "";
  switch (error.code) {
    case "email_address_invalid":
      return `That email address isn’t accepted — please use a real email address (test domains like example.com are blocked).${hint}`;
    case "email_address_not_authorized":
      return `We couldn’t send a confirmation email to that address. Please try another email.${hint}`;
    case "weak_password":
      return `Please choose a stronger password — at least 8 characters, mixing letters and numbers.${hint}`;
    case "user_already_exists":
    case "email_exists":
      return "An account with this email already exists. Try signing in instead.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts right now. Please wait a minute and try again.";
    case "signup_disabled":
    case "email_provider_disabled":
      return "New sign-ups are currently turned off.";
    case "email_not_confirmed":
      return "Please confirm your email first — check your inbox for the link.";
    case "invalid_credentials":
      return "We couldn’t sign you in. Check your email and password.";
    default:
      return mode === "in"
        ? `We couldn’t sign you in. Check your email and password.${hint}`
        : `We couldn’t create that account. Please check your details and try again.${hint}`;
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function passwordStrength(pw: string) {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score++;
  return Math.max(score, 1);
}
const STRENGTH_LABEL = ["", "Weak", "Fair", "Good", "Strong"];

function AuthField({
  label,
  error,
  action,
  children,
}: {
  label: string;
  error?: string;
  action?: React.ReactNode;
  children: (id: string) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div className={`auth-field ${error ? "has-error" : ""}`}>
      <div className="auth-label-row">
        <label htmlFor={id}>{label}</label>
        {action}
      </div>
      {children(id)}
      {error && (
        <small className="auth-error" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}

function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  invalid?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="auth-input">
      <input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        aria-invalid={invalid || undefined}
        placeholder="••••••••"
      />
      <button
        type="button"
        className="auth-eye"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

function StrengthMeter({ password }: { password: string }) {
  const level = passwordStrength(password);
  return (
    <div className="auth-strength" data-level={level} aria-live="polite">
      <span>
        <i />
        <i />
        <i />
        <i />
      </span>
      <small>
        {level ? `${STRENGTH_LABEL[level]} password` : "Use at least 8 characters"}
      </small>
    </div>
  );
}

function AuthPanel({ reason, onDone }: { reason: string; onDone: () => void }) {
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [fieldErr, setFieldErr] = useState<{
    name?: string;
    email?: string;
    password?: string;
  }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sent, setSent] = useState(false);

  const go = (next: "in" | "up" | "forgot") => {
    setMode(next);
    setFieldErr({});
    setError("");
    setNotice("");
    setSent(false);
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    const errs: typeof fieldErr = {};
    if (!EMAIL_RE.test(form.email.trim()))
      errs.email = "Enter a valid email address.";
    if (mode === "up" && form.name.trim().length < 2)
      errs.name = "Please enter your name.";
    if (mode === "up" && form.password.length < 8)
      errs.password = "Use at least 8 characters.";
    if (mode === "in" && !form.password)
      errs.password = "Enter your password.";
    setFieldErr(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    const supabase = supabaseBrowser();
    if (mode === "forgot") {
      const { error: resetError } = await supabaseImplicit().auth.resetPasswordForEmail(
        form.email.trim(),
        { redirectTo: `${window.location.origin}/?reset=1` },
      );
      setBusy(false);
      if (resetError && /rate|too many|seconds/i.test(resetError.message))
        return setError(
          "Too many attempts right now. Please wait a minute and try again.",
        );
      // Same message whether or not the email has an account, so nobody can probe for accounts.
      setSent(true);
      return;
    }
    if (mode === "in") {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: form.email.trim(),
        password: form.password,
      });
      setBusy(false);
      if (signInError) return setError(authMessage(signInError, "in"));
      onDone();
    } else {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: form.email.trim(),
        password: form.password,
        options: { data: { full_name: form.name.trim() } },
      });
      setBusy(false);
      if (signUpError) return setError(authMessage(signUpError, "up"));
      if (data.session) onDone();
      else
        setNotice(
          "Almost there — check your email to confirm your account, then sign in.",
        );
    }
  }

  const heading =
    mode === "in"
      ? "Welcome back"
      : mode === "up"
        ? "Create your account"
        : "Reset your password";
  const sub =
    mode === "forgot"
      ? "Enter your account email and we’ll send you a link to choose a new password."
      : reason;

  return (
    <div className="auth-shell store-container">
      <aside className="auth-aside" aria-hidden="true">
        <BrandMark />
        <div>
          <h2>Everything for your sound.</h2>
          <p>
            Guitars, strings and gear from authorized partners, delivered fast
            across the Philippines.
          </p>
          <ul>
            <li>
              <PackageCheck size={18} />
              <span>
                <strong>Track every order</strong>
                See status and payment in one place
              </span>
            </li>
            <li>
              <Heart size={18} />
              <span>
                <strong>Save your favorites</strong>
                Keep a wishlist for later
              </span>
            </li>
            <li>
              <ShieldCheck size={18} />
              <span>
                <strong>Authentic gear</strong>
                Authorized supply partners only
              </span>
            </li>
          </ul>
        </div>
        <small>© SZKC Music Store</small>
      </aside>

      <section className="auth-card">
        {mode === "forgot" ? (
          <button type="button" className="auth-back" onClick={() => go("in")}>
            <ArrowLeft size={15} /> Back to sign in
          </button>
        ) : (
          <div className="auth-tabs" role="tablist" data-mode={mode}>
            <span className="auth-tab-pill" />
            <button
              type="button"
              role="tab"
              aria-selected={mode === "in"}
              onClick={() => go("in")}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "up"}
              onClick={() => go("up")}
            >
              Create account
            </button>
          </div>
        )}

        <div className="auth-body" key={`${mode}-${sent}`}>
          {sent ? (
            <div className="auth-sent">
              <span>
                <Check size={28} />
              </span>
              <h1>Check your email</h1>
              <p>
                If an account exists for <strong>{form.email.trim()}</strong>,
                we’ve sent a link to reset your password. It can take a minute —
                check your spam folder too.
              </p>
              <button
                type="button"
                className="auth-submit secondary"
                onClick={() => go("in")}
              >
                Back to sign in
              </button>
            </div>
          ) : (
            <>
              <h1>{heading}</h1>
              <p className="auth-sub">{sub}</p>
              <form onSubmit={submit} noValidate>
                {error && (
                  <p className="auth-banner error" role="alert">
                    {error}
                  </p>
                )}
                {notice && (
                  <p className="auth-banner ok" role="status">
                    {notice}
                  </p>
                )}
                {mode === "up" && (
                  <AuthField label="Full name" error={fieldErr.name}>
                    {(id) => (
                      <div className="auth-input">
                        <input
                          id={id}
                          value={form.name}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, name: e.target.value }))
                          }
                          autoComplete="name"
                          placeholder="Juan Dela Cruz"
                          aria-invalid={!!fieldErr.name || undefined}
                        />
                      </div>
                    )}
                  </AuthField>
                )}
                <AuthField label="Email" error={fieldErr.email}>
                  {(id) => (
                    <div className="auth-input">
                      <input
                        id={id}
                        type="email"
                        inputMode="email"
                        value={form.email}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, email: e.target.value }))
                        }
                        autoComplete="email"
                        placeholder="you@email.com"
                        aria-invalid={!!fieldErr.email || undefined}
                      />
                    </div>
                  )}
                </AuthField>
                {mode !== "forgot" && (
                  <AuthField
                    label="Password"
                    error={fieldErr.password}
                    action={
                      mode === "in" ? (
                        <button
                          type="button"
                          className="auth-link"
                          onClick={() => go("forgot")}
                        >
                          Forgot password?
                        </button>
                      ) : undefined
                    }
                  >
                    {(id) => (
                      <>
                        <PasswordInput
                          id={id}
                          value={form.password}
                          onChange={(value) =>
                            setForm((f) => ({ ...f, password: value }))
                          }
                          autoComplete={
                            mode === "in" ? "current-password" : "new-password"
                          }
                          invalid={!!fieldErr.password}
                        />
                        {mode === "up" && (
                          <StrengthMeter password={form.password} />
                        )}
                      </>
                    )}
                  </AuthField>
                )}
                <button className="auth-submit" disabled={busy}>
                  {busy ? (
                    <>
                      <i className="auth-spin" /> Please wait…
                    </>
                  ) : mode === "in" ? (
                    "Sign in"
                  ) : mode === "up" ? (
                    "Create account"
                  ) : (
                    "Send reset link"
                  )}
                </button>
              </form>
              {mode !== "forgot" && (
                <p className="auth-switch">
                  {mode === "in"
                    ? "New to SZKC? "
                    : "Already have an account? "}
                  <button
                    type="button"
                    className="auth-link"
                    onClick={() => go(mode === "in" ? "up" : "in")}
                  >
                    {mode === "in" ? "Create an account" : "Sign in"}
                  </button>
                </p>
              )}
            </>
          )}
        </div>
        <p className="auth-trust">
          <Lock size={13} /> Secure sign-in · Your details are encrypted
        </p>
      </section>
    </div>
  );
}

/** Shown after the customer opens the reset link from their email. */
function ResetPasswordPanel({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErr, setFieldErr] = useState<{
    password?: string;
    confirm?: string;
  }>({});

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const errs: typeof fieldErr = {};
    if (password.length < 8) errs.password = "Use at least 8 characters.";
    if (confirm !== password) errs.confirm = "The two passwords don’t match.";
    setFieldErr(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const { error: updateError } = await supabaseBrowser().auth.updateUser({
      password,
    });
    setBusy(false);
    if (updateError) {
      return setError(
        /session/i.test(updateError.message)
          ? "This reset link is invalid or has expired. Please request a new one."
          : /same|different/i.test(updateError.message)
            ? "Choose a password you haven’t used before."
            : "We couldn’t update your password. Please try again.",
      );
    }
    onDone();
  }

  return (
    <div className="auth-overlay">
      <section className="auth-card auth-reset">
        <div className="auth-body">
          <span className="auth-badge">
            <Lock size={22} />
          </span>
          <h1>Choose a new password</h1>
          <p className="auth-sub">
            Pick a strong password you haven’t used on this site before.
          </p>
          <form onSubmit={submit} noValidate>
            {error && (
              <p className="auth-banner error" role="alert">
                {error}
              </p>
            )}
            <AuthField label="New password" error={fieldErr.password}>
              {(id) => (
                <>
                  <PasswordInput
                    id={id}
                    value={password}
                    onChange={setPassword}
                    autoComplete="new-password"
                    invalid={!!fieldErr.password}
                  />
                  <StrengthMeter password={password} />
                </>
              )}
            </AuthField>
            <AuthField label="Confirm new password" error={fieldErr.confirm}>
              {(id) => (
                <PasswordInput
                  id={id}
                  value={confirm}
                  onChange={setConfirm}
                  autoComplete="new-password"
                  invalid={!!fieldErr.confirm}
                />
              )}
            </AuthField>
            <button className="auth-submit" disabled={busy}>
              {busy ? (
                <>
                  <i className="auth-spin" /> Please wait…
                </>
              ) : (
                "Update password"
              )}
            </button>
          </form>
          <p className="auth-switch">
            <button type="button" className="auth-link" onClick={onDone}>
              Cancel
            </button>
          </p>
        </div>
      </section>
    </div>
  );
}

function useCountdown(dueAt: string | null) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!dueAt) {
      setLeft(null);
      return;
    }
    const tick = () =>
      setLeft(Math.max(0, new Date(dueAt).getTime() - Date.now()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [dueAt]);
  return left;
}
const clock = (ms: number) =>
  `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;
const cardBrand = (digits: string) =>
  /^4/.test(digits)
    ? "Visa"
    : /^(5[1-5]|2[2-7])/.test(digits)
      ? "Mastercard"
      : "";
const groupCard = (value: string) =>
  value
    .replace(/\D/g, "")
    .slice(0, 19)
    .replace(/(.{4})/g, "$1 ")
    .trim();
const formatExpiry = (value: string) => {
  const d = value.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

/** Demo payment page. It talks to /api/payments (a simulated gateway): no real money moves. */
function PaymentScreen({
  target,
  onPaid,
  onSwitched,
  onViewOrders,
  onShop,
}: {
  target: PayTarget;
  onPaid: () => void;
  onSwitched: () => void;
  onViewOrders: () => void;
  onShop: () => void;
}) {
  const left = useCountdown(target.dueAt);
  const expired = left !== null && left <= 0;
  const [method, setMethod] = useState(target.method);
  const [changing, setChanging] = useState(false);
  const isGcash = method === "GCash";
  const [stage, setStage] = useState<
    "form" | "choose" | "processing" | "paid" | "cod"
  >("form");
  const [pick, setPick] = useState(target.method);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [receipt, setReceipt] = useState<{
    reference: string;
    detail: string;
    at: string;
  } | null>(null);
  const [card, setCard] = useState({
    number: "",
    name: "",
    expiry: "",
    cvc: "",
  });
  const [gcash, setGcash] = useState({ mobile: "", otp: "", sent: false });
  const brand = cardBrand(card.number.replace(/\s/g, ""));

  async function pay() {
    setError("");
    if (isGcash && !gcash.sent) {
      if (!/^(09|\+639)\d{9}$/.test(gcash.mobile.replace(/[\s-]/g, "")))
        return setError(
          "Enter a valid GCash mobile number, e.g. 0917 555 0184.",
        );
      setGcash((g) => ({ ...g, sent: true }));
      return;
    }
    setStage("processing");
    setText(isGcash ? "Authorizing with GCash…" : "Contacting your bank…");
    const timer = window.setTimeout(
      () => setText("Confirming your payment…"),
      1100,
    );
    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: target.id,
          method,
          card: isGcash ? undefined : card,
          gcash: isGcash ? { mobile: gcash.mobile, otp: gcash.otp } : undefined,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        reference?: string;
        detail?: string;
      };
      if (!response.ok || !data.ok) {
        setError(data.error ?? "Payment failed. Please try again.");
        setStage("form");
      } else {
        setReceipt({
          reference: data.reference ?? "",
          detail: data.detail ?? method,
          at: new Date().toLocaleString("en-PH", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Asia/Manila",
          }),
        });
        setStage("paid");
        onPaid();
      }
    } catch {
      setError(
        "We couldn’t reach the payment service. Check your connection and try again.",
      );
      setStage("form");
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function switchTo(next: string) {
    if (next === method || changing) return;
    setError("");
    setChanging(true);
    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: target.id,
          action: "switch",
          method: next,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setError(data.error ?? "Could not change the payment method.");
        return;
      }
      setMethod(next);
      setGcash((g) => ({ ...g, otp: "", sent: false }));
      onSwitched();
      setStage(next === "Cash on Delivery" ? "cod" : "form");
    } catch {
      setError("We couldn’t reach the payment service. Please try again.");
    } finally {
      setChanging(false);
    }
  }

  if (stage === "choose") {
    const options = [
      { id: "GCash", title: "GCash", note: "Pay instantly (demo)", icon: <span className="gcash">G</span> },
      { id: "Credit/Debit Card", title: "Credit or debit card", note: "Visa or Mastercard (demo)", icon: <CreditCard size={18} /> },
      { id: "Cash on Delivery", title: "Cash on delivery", note: "Pay when your order arrives", icon: <Truck size={18} /> },
    ];
    const confirm = () =>
      pick === method ? setStage("form") : void switchTo(pick);
    return (
      <div className="checkout-page store-container">
        <CheckoutSteps step={3} />
        <form
          className="checkout-form"
          onSubmit={(event) => {
            event.preventDefault();
            confirm();
          }}
        >
          <button
            type="button"
            className="back-link"
            onClick={() => {
              setError("");
              setStage("form");
            }}
          >
            <ArrowLeft size={15} /> Back to payment
          </button>
          <span className="eyebrow">Payment method</span>
          <h1>How would you like to pay?</h1>
          <section>
            <div className="payment-options">
              {options.map((option) => (
                <label key={option.id}>
                  <input
                    type="radio"
                    name="payment"
                    checked={pick === option.id}
                    onChange={() => setPick(option.id)}
                  />
                  {option.icon}
                  <span>
                    <strong>{option.title}</strong>
                    <small>{option.note}</small>
                  </span>
                </label>
              ))}
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </section>
          <button type="submit" hidden />
        </form>
        <aside className="order-summary checkout-summary">
          <h2>Order {target.id}</h2>
          <span>
            <small>Amount due</small>
            <strong>{formatPeso(target.total)}</strong>
          </span>
          {left !== null && (
            <span>
              <small>Pay within</small>
              <strong>{clock(left)}</strong>
            </span>
          )}
          <Button onClick={confirm} disabled={changing}>
            Continue
          </Button>
          <p>
            <ShieldCheck size={14} /> Your items are reserved until the timer
            ends
          </p>
        </aside>
      </div>
    );
  }
  if (stage === "cod") {
    return (
      <div className="checkout-success store-container">
        <CheckoutSteps step={4} />
        <span>
          <Check size={34} />
        </span>
        <h1>Order received</h1>
        <p>
          Order <strong>{target.id}</strong> is now Cash on delivery. Please
          prepare {formatPeso(target.total)} when it arrives.
        </p>
        <div className="receipt-actions">
          <Button onClick={onViewOrders}>View my orders</Button>
          <Button kind="secondary" onClick={onShop}>
            Continue shopping
          </Button>
        </div>
      </div>
    );
  }
  if (stage === "paid" && receipt) {
    return (
      <div className="checkout-success store-container">
        <CheckoutSteps step={4} />
        <span>
          <Check size={34} />
        </span>
        <h1>Payment successful</h1>
        <p>
          Thank you! We’ve received {formatPeso(target.total)} for order{" "}
          <strong>{target.id}</strong>. We’ll prepare it for delivery.
        </p>
        <dl className="receipt">
          <div>
            <dt>Order</dt>
            <dd>{target.id}</dd>
          </div>
          <div>
            <dt>Reference</dt>
            <dd>{receipt.reference}</dd>
          </div>
          <div>
            <dt>Paid with</dt>
            <dd>{receipt.detail}</dd>
          </div>
          <div>
            <dt>Amount</dt>
            <dd>{formatPeso(target.total)}</dd>
          </div>
          <div>
            <dt>Date</dt>
            <dd>{receipt.at}</dd>
          </div>
        </dl>
        <div className="receipt-actions">
          <Button onClick={onViewOrders}>View my orders</Button>
          <Button kind="secondary" onClick={onShop}>
            Continue shopping
          </Button>
        </div>
      </div>
    );
  }
  if (stage === "processing") {
    return (
      <div
        className="checkout-success store-container"
        role="status"
        aria-live="polite"
      >
        <CheckoutSteps step={3} />
        <span className="spinner-wrap">
          <i className="spinner" />
        </span>
        <h1>Processing payment</h1>
        <p>
          {text}
          <br />
          Please don’t close this page.
        </p>
      </div>
    );
  }
  if (expired) {
    return (
      <div className="checkout-success store-container">
        <span className="warn">
          <Lock size={30} />
        </span>
        <h1>Payment window expired</h1>
        <p>
          Order <strong>{target.id}</strong> wasn’t paid in time, so it was
          released and the items went back in stock. You can place a new order
          any time.
        </p>
        <Button onClick={onShop}>Back to the store</Button>
      </div>
    );
  }
  const urgent = left !== null && left < 5 * 60 * 1000;
  return (
    <div className="checkout-page store-container">
      <CheckoutSteps step={3} />
      <form
        className="checkout-form"
        onSubmit={(event) => {
          event.preventDefault();
          void pay();
        }}
      >
        <button
          type="button"
          className="back-link"
          onClick={() => {
            setError("");
            setPick(method);
            setStage("choose");
          }}
        >
          <ArrowLeft size={15} /> Change payment method
        </button>
        <span className="eyebrow">Secure payment</span>
        <h1>{isGcash ? "Pay with GCash" : "Pay by card"}</h1>
        <div className="demo-banner">
          <Lock size={14} /> Demo payment — no real money is charged and no real
          cards are accepted.
        </div>
        <section>
          {isGcash ? (
            <>
              <h2>
                <span className="gcash">G</span> GCash
              </h2>
              <div className="form-grid">
                <label className="wide">
                  GCash mobile number
                  <input
                    value={gcash.mobile}
                    onChange={(e) =>
                      setGcash((g) => ({
                        ...g,
                        mobile: e.target.value,
                        sent: false,
                        otp: "",
                      }))
                    }
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="0917 555 0184"
                    required
                  />
                </label>
                {gcash.sent && (
                  <>
                    <div className="wide sms-bubble">
                      <small>Demo SMS</small>Your GCash verification code is{" "}
                      <strong>123456</strong>. Never share it with anyone.
                    </div>
                    <label className="wide">
                      6-digit verification code
                      <input
                        value={gcash.otp}
                        onChange={(e) =>
                          setGcash((g) => ({
                            ...g,
                            otp: e.target.value.replace(/\D/g, "").slice(0, 6),
                          }))
                        }
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        autoFocus
                        required
                      />
                    </label>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <h2>
                <CreditCard size={16} /> Card details
              </h2>
              <div className="form-grid">
                <label className="wide">
                  Card number
                  <span className="input-with-badge">
                    <input
                      value={card.number}
                      onChange={(e) =>
                        setCard((c) => ({
                          ...c,
                          number: groupCard(e.target.value),
                        }))
                      }
                      inputMode="numeric"
                      autoComplete="cc-number"
                      placeholder="4242 4242 4242 4242"
                      required
                    />
                    {brand && <em>{brand}</em>}
                  </span>
                </label>
                <label className="wide">
                  Name on card
                  <input
                    value={card.name}
                    onChange={(e) =>
                      setCard((c) => ({ ...c, name: e.target.value }))
                    }
                    autoComplete="cc-name"
                    required
                  />
                </label>
                <label>
                  Expiry (MM/YY)
                  <input
                    value={card.expiry}
                    onChange={(e) =>
                      setCard((c) => ({
                        ...c,
                        expiry: formatExpiry(e.target.value),
                      }))
                    }
                    inputMode="numeric"
                    autoComplete="cc-exp"
                    placeholder="MM/YY"
                    maxLength={5}
                    required
                  />
                </label>
                <label>
                  CVC
                  <input
                    value={card.cvc}
                    onChange={(e) =>
                      setCard((c) => ({
                        ...c,
                        cvc: e.target.value.replace(/\D/g, "").slice(0, 4),
                      }))
                    }
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    placeholder="123"
                    maxLength={4}
                    required
                  />
                </label>
              </div>
              <button
                type="button"
                className="test-card-link"
                onClick={() =>
                  setCard({
                    number: "4242 4242 4242 4242",
                    name: "Demo Customer",
                    expiry: `12/${String((new Date().getFullYear() + 3) % 100).padStart(2, "0")}`,
                    cvc: "123",
                  })
                }
              >
                Fill in demo test card
              </button>
            </>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </section>
        <button type="submit" hidden />
      </form>
      <aside className="order-summary checkout-summary">
        <h2>Order {target.id}</h2>
        <span>
          <small>Amount due</small>
          <strong>{formatPeso(target.total)}</strong>
        </span>
        {left !== null && (
          <span>
            <small>Pay within</small>
            <strong className={urgent ? "urgent" : ""}>{clock(left)}</strong>
          </span>
        )}
        <div className="summary-total">
          <small>Total</small>
          <strong>{formatPeso(target.total)}</strong>
        </div>
        <Button onClick={() => void pay()}>
          <Lock size={15} />{" "}
          {isGcash && !gcash.sent
            ? "Send verification code"
            : `Pay ${formatPeso(target.total)}`}
        </Button>
        <p>
          <ShieldCheck size={14} /> Your items are reserved until the timer ends
        </p>
      </aside>
      <div className="mobile-pay-bar">
        <div>
          <small>
            {left !== null ? (
              <span className={urgent ? "urgent" : ""}>{clock(left)} left</span>
            ) : (
              "Amount due"
            )}
          </small>
          <strong>{formatPeso(target.total)}</strong>
        </div>
        <Button onClick={() => void pay()}>
          <Lock size={15} /> {isGcash && !gcash.sent ? "Send code" : "Pay now"}
        </Button>
      </div>
    </div>
  );
}

type PaymentRecord = {
  status: string;
  method: string;
  reference: string | null;
  detail: string | null;
  due_at: string | null;
};

function PaymentLine({
  order,
  onPay,
}: {
  order: OrderRecord;
  onPay: (target: PayTarget) => void;
}) {
  const pay = paymentOf(order);
  const left = useCountdown(
    order.status === "Processing" && pay?.status === "Pending"
      ? pay.due_at
      : null,
  );
  if (!pay) return null;
  const online = pay.method !== "Cash on Delivery";
  let label = "";
  if (pay.status === "Paid")
    label = `Paid · ${pay.detail ?? pay.method}${pay.reference ? ` · Ref ${pay.reference}` : ""}`;
  else if (pay.status === "Refunded")
    label = `Refunded to ${pay.detail ?? "your original payment method"}`;
  else if (order.status === "Cancelled" || pay.status === "Failed")
    label = "Payment not completed";
  else if (!online) label = "Pay in cash when your order arrives";
  else
    label =
      left !== null && left <= 0
        ? "Payment window expired"
        : `Awaiting payment${left !== null ? ` · ${clock(left)} left` : ""}`;
  const canPay =
    online &&
    order.status === "Processing" &&
    pay.status === "Pending" &&
    (left === null || left > 0);
  return (
    <div className="order-payment">
      <span className={`pay-dot ${pay.status.toLowerCase()}`} />
      <span>{label}</span>
      {canPay && (
        <Button
          onClick={() =>
            onPay({
              id: order.id,
              total: Number(order.total),
              method: pay.method,
              dueAt: pay.due_at,
            })
          }
        >
          Pay now
        </Button>
      )}
    </div>
  );
}

type CustomerRecord = {
  name: string;
  phone: string | null;
  city: string | null;
  address: string | null;
  created_at: string;
} | null;

function Checkout({
  cart,
  user,
  customer,
  onAuth,
  onPlaced,
  onViewOrders,
  onPay,
}: {
  cart: CartLine[];
  user: StoreUser;
  customer: CustomerRecord;
  onAuth: () => void;
  onPlaced: () => void;
  onViewOrders: () => void;
  onPay: (target: PayTarget) => void;
}) {
  const { settings } = useCatalog();
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    address: "",
    city: "",
    postal: "",
    payment: "GCash",
    note: "",
  });
  const [prefilled, setPrefilled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState<{ id: string; total: number } | null>(
    null,
  );

  useEffect(() => {
    if (prefilled || !customer) return;
    setForm((f) => ({
      ...f,
      name: customer.name,
      phone: customer.phone ?? "",
      address: customer.address ?? "",
      city: customer.city ?? "",
    }));
    setPrefilled(true);
  }, [customer, prefilled]);

  const subtotal = cart.reduce(
    (sum, line) => sum + line.product.price * line.qty,
    0,
  );
  const shipping = shippingFor(subtotal, settings);

  if (!user)
    return (
      <AuthPanel
        reason="Sign in or create an account to place your order."
        onDone={onAuth}
      />
    );
  if (placed) {
    return (
      <div className="checkout-success store-container">
        <CheckoutSteps step={4} />
        <span>
          <Check size={34} />
        </span>
        <h1>Order received</h1>
        <p>
          Thank you! Your order <strong>{placed.id}</strong> (
          {formatPeso(placed.total)}) is confirmed. Please prepare the exact
          amount — you’ll pay in cash when it arrives.
        </p>
        <Button onClick={onViewOrders}>View order history</Button>
      </div>
    );
  }

  async function place() {
    setBusy(true);
    setError("");
    const { data, error: rpcError } = await supabaseBrowser().rpc(
      "musical_place_order",
      {
        p_items: cart.map((line) => ({ id: line.product.id, qty: line.qty })),
        p_name: form.name,
        p_phone: form.phone,
        p_address: form.address,
        p_city: form.city,
        p_postal: form.postal,
        p_payment: form.payment,
        p_note: form.note || null,
      },
    );
    setBusy(false);
    if (rpcError) {
      setError(friendlyError(rpcError));
      if (rpcError.message.includes("out_of_stock")) router.refresh(); // pull fresh stock levels
      return;
    }
    const result = data as {
      order_id: string;
      total: number;
      method: string;
      due_at: string | null;
    };
    onPlaced();
    router.refresh();
    if (result.method === "Cash on Delivery")
      setPlaced({ id: result.order_id, total: Number(result.total) });
    else
      onPay({
        id: result.order_id,
        total: Number(result.total),
        method: result.method,
        dueAt: result.due_at,
      });
  }

  const set =
    (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [key]: event.target.value }));
  const payments = [
    {
      id: "GCash",
      title: "GCash",
      note: "Pay instantly in the next step (demo)",
      icon: <span className="gcash">G</span>,
    },
    {
      id: "Credit/Debit Card",
      title: "Credit or debit card",
      note: "Visa or Mastercard in the next step (demo)",
      icon: <CreditCard size={18} />,
    },
    {
      id: "Cash on Delivery",
      title: "Cash on delivery",
      note: "Pay when your order arrives",
      icon: <Truck size={18} />,
    },
  ];

  return (
    <div className="checkout-page store-container">
      <CheckoutSteps step={2} />
      <form
        className="checkout-form"
        onSubmit={(event) => {
          event.preventDefault();
          void place();
        }}
      >
        <span className="eyebrow">Secure checkout</span>
        <h1>Delivery & payment</h1>
        <section>
          <h2>
            <span>1</span> Contact
          </h2>
          <div className="form-grid">
            <label>
              Full name
              <input
                value={form.name}
                onChange={set("name")}
                required
                minLength={2}
                autoComplete="name"
              />
            </label>
            <label>
              Email
              <input value={user.email} readOnly />
            </label>
            <label className="wide">
              Mobile number
              <input
                value={form.phone}
                onChange={set("phone")}
                required
                placeholder="+63 917 555 0184"
                autoComplete="tel"
                inputMode="tel"
                pattern="\+?[0-9][0-9 \-]{7,17}"
                title="Enter a valid mobile number, e.g. 0917 555 0184"
              />
            </label>
          </div>
        </section>
        <section>
          <h2>
            <span>2</span> Delivery address
          </h2>
          <div className="form-grid">
            <label className="wide">
              Street address
              <input
                value={form.address}
                onChange={set("address")}
                required
                minLength={5}
                autoComplete="street-address"
              />
            </label>
            <label>
              City
              <input
                value={form.city}
                onChange={set("city")}
                required
                autoComplete="address-level2"
              />
            </label>
            <label>
              Postal code
              <input
                value={form.postal}
                onChange={set("postal")}
                autoComplete="postal-code"
              />
            </label>
          </div>
        </section>
        <section>
          <h2>
            <span>3</span> Payment
          </h2>
          <div className="payment-options">
            {payments.map((option) => (
              <label key={option.id}>
                <input
                  type="radio"
                  name="payment"
                  checked={form.payment === option.id}
                  onChange={() =>
                    setForm((f) => ({ ...f, payment: option.id }))
                  }
                />
                {option.icon}
                <span>
                  <strong>{option.title}</strong>
                  <small>{option.note}</small>
                </span>
              </label>
            ))}
          </div>
        </section>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" hidden />
      </form>
      <aside className="order-summary checkout-summary">
        <h2>Your order</h2>
        <ShippingProgress subtotal={subtotal} />
        {cart.map((line) => (
          <span key={line.product.id}>
            <small>
              {line.qty}× {line.product.name}
            </small>
            <strong>{formatPeso(line.qty * line.product.price)}</strong>
          </span>
        ))}
        <span>
          <small>Shipping</small>
          <strong>{shipping === 0 ? "Free" : formatPeso(shipping)}</strong>
        </span>
        <div className="summary-total">
          <small>Total</small>
          <strong>{formatPeso(subtotal + shipping)}</strong>
        </div>
        <Button disabled={!cart.length || busy} onClick={() => void place()}>
          {busy
            ? "Placing order…"
            : form.payment === "Cash on Delivery"
              ? "Place order"
              : "Place order & pay"}
        </Button>
        <p>
          <ShieldCheck size={14} />{" "}
          {form.payment === "Cash on Delivery"
            ? "Prices are confirmed by SZKC when you place the order"
            : `You’ll pay on the next step. Items are reserved for ${settings.paymentWindowMinutes} minute${settings.paymentWindowMinutes === 1 ? "" : "s"}.`}
        </p>
      </aside>
      <div className="mobile-pay-bar">
        <div>
          <small>Total</small>
          <strong>{formatPeso(subtotal + shipping)}</strong>
        </div>
        <Button disabled={!cart.length || busy} onClick={() => void place()}>
          {busy
            ? "Placing order…"
            : form.payment === "Cash on Delivery"
              ? "Place order"
              : "Place order & pay"}
        </Button>
      </div>
    </div>
  );
}

type OrderRecord = {
  id: string;
  status: string;
  total: number | string;
  ordered_at: string;
  payment_method: string;
  musical_order_items: {
    product_id: string;
    qty: number;
    unit_price: number | string;
  }[];
  musical_payments: PaymentRecord | PaymentRecord[] | null;
};
const paymentOf = (order: OrderRecord): PaymentRecord | null =>
  Array.isArray(order.musical_payments)
    ? (order.musical_payments[0] ?? null)
    : order.musical_payments;

function Account({
  user,
  customer,
  orders,
  ordersLoading,
  wishlist,
  openProduct,
  add,
  toggleWish,
  onAuth,
  reload,
  signOut,
  onPay,
}: {
  onPay: (target: PayTarget) => void;
  user: StoreUser;
  customer: CustomerRecord;
  orders: OrderRecord[];
  ordersLoading: boolean;
  wishlist: string[];
  openProduct: (product: Product) => void;
  add: (product: Product) => void;
  toggleWish: (id: string) => void;
  onAuth: () => void;
  reload: () => void;
  signOut: () => void;
}) {
  const { products, byId } = useCatalog();
  const router = useRouter();
  const [tab, setTab] = useState<
    "overview" | "orders" | "wishlist" | "profile"
  >("overview");
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState({
    name: "",
    phone: "",
    city: "",
    address: "",
  });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);

  useEffect(() => {
    setProfile({
      name: customer?.name ?? "",
      phone: customer?.phone ?? "",
      city: customer?.city ?? "",
      address: customer?.address ?? "",
    });
  }, [customer]);

  if (!user)
    return (
      <AuthPanel
        reason="Sign in to see your orders, saved items and profile."
        onDone={onAuth}
      />
    );

  const name = customer?.name ?? user.email.split("@")[0];
  const wished = products.filter((product) => wishlist.includes(product.id));
  const active = orders.filter((o) => o.status !== "Cancelled");
  const purchased = Array.from(
    new Set(
      active.flatMap((o) => o.musical_order_items.map((i) => i.product_id)),
    ),
  )
    .map((id) => byId.get(id))
    .filter(Boolean) as Product[];
  const replacement = Array.from(
    new Set(purchased.flatMap((p) => p.compatible)),
  )
    .map((id) => byId.get(id))
    .filter((p): p is Product => !!p && !purchased.includes(p))
    .slice(0, 4);

  async function cancel(order: OrderRecord) {
    const paid = paymentOf(order)?.status === "Paid";
    setBusy(true);
    const { error } = await supabaseBrowser().rpc("musical_cancel_my_order", {
      p_order_id: order.id,
    });
    setBusy(false);
    setConfirmCancel(null);
    setMessage(
      error
        ? friendlyError(error)
        : paid
          ? `Order ${order.id} was cancelled and your payment was refunded to the original method (demo: 3–5 business days).`
          : `Order ${order.id} was cancelled. The items went back into stock.`,
    );
    reload();
    router.refresh();
  }

  async function saveProfile() {
    setBusy(true);
    const { error } = await supabaseBrowser().rpc("musical_update_profile", {
      p_name: profile.name,
      p_phone: profile.phone,
      p_city: profile.city,
      p_address: profile.address,
    });
    setBusy(false);
    if (error) return setMessage(friendlyError(error));
    setMessage("Profile saved.");
    setEditing(false);
    reload();
  }

  const OrderCard = ({ order }: { order: OrderRecord }) => (
    <section className="order-card" key={order.id}>
      <div className="order-card-head">
        <div>
          <small>Order {order.id}</small>
          <strong>
            {order.status === "Completed"
              ? "Delivered"
              : order.status === "Processing"
                ? "Placed"
                : order.status}{" "}
            · {longDate(order.ordered_at)}
          </strong>
        </div>
        <span>
          <PackageCheck size={15} /> {order.status}
        </span>
      </div>
      {order.musical_order_items.map((item) => {
        const product = byId.get(item.product_id);
        return (
          <div className="order-product" key={item.product_id}>
            {product ? (
              <ProductVisual product={product} />
            ) : (
              <div className="product-visual" />
            )}
            <div>
              <strong>
                {product
                  ? `${product.brand} ${product.name}`
                  : "Item no longer listed"}
              </strong>
              <span>
                Qty {item.qty} · {formatPeso(Number(item.unit_price))}
              </span>
            </div>
            {product && (
              <Button
                kind="secondary"
                onClick={() => add(product)}
                disabled={!product.stock}
              >
                Buy it again
              </Button>
            )}
          </div>
        );
      })}
      <PaymentLine order={order} onPay={onPay} />
      <div className="order-product order-total-row">
        <strong>Total {formatPeso(Number(order.total))}</strong>
        {order.status === "Processing" &&
          (confirmCancel === order.id ? (
            <span className="cancel-confirm">
              <small>
                {paymentOf(order)?.status === "Paid"
                  ? "Cancel and refund this order?"
                  : "Cancel this order?"}
              </small>
              <Button
                kind="secondary"
                disabled={busy}
                onClick={() => void cancel(order)}
              >
                {busy ? "Cancelling…" : "Yes, cancel"}
              </Button>
              <Button kind="ghost" onClick={() => setConfirmCancel(null)}>
                Keep order
              </Button>
            </span>
          ) : (
            <Button kind="secondary" onClick={() => setConfirmCancel(order.id)}>
              Cancel order
            </Button>
          ))}
      </div>
    </section>
  );

  return (
    <div className="account-page store-container">
      <div className="account-hero">
        <div className="account-avatar">{name.charAt(0).toUpperCase()}</div>
        <div>
          <span className="eyebrow">Welcome back</span>
          <h1>{name}</h1>
          <p>
            {customer
              ? `Member since ${new Date(customer.created_at).toLocaleDateString("en-PH", { month: "long", year: "numeric" })} · `
              : ""}
            {active.length} order{active.length === 1 ? "" : "s"}
          </p>
        </div>
        <Button kind="secondary" onClick={signOut}>
          <LogOut size={15} /> Sign out
        </Button>
      </div>
      <div className="account-tabs">
        {(["overview", "orders", "wishlist", "profile"] as const).map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}{" "}
            {t === "wishlist" && <span>{wished.length}</span>}
          </button>
        ))}
      </div>
      {message && (
        <p role="status" className="account-message">
          {message}
        </p>
      )}
      {ordersLoading && !orders.length && (
        <div className="skeleton-card" aria-label="Loading your orders">
          <i />
          <i />
          <i />
        </div>
      )}

      {tab === "overview" && (
        <>
          {orders[0] ? (
            <OrderCard order={orders[0]} />
          ) : (
            !ordersLoading && (
              <div className="empty-state">
                <ShoppingBag size={28} />
                <h3>No orders yet</h3>
                <p>Your orders will appear here after checkout.</p>
              </div>
            )
          )}
          <ProductRow
            title="Buy it again"
            subtitle="From your recent purchases"
            products={purchased.slice(0, 4)}
            onOpen={openProduct}
            onAdd={add}
            wishlist={wishlist}
            toggleWish={toggleWish}
          />
          <ProductRow
            title="Replace your parts"
            subtitle="Based on what you play"
            products={replacement}
            onOpen={openProduct}
            onAdd={add}
            wishlist={wishlist}
            toggleWish={toggleWish}
          />
        </>
      )}
      {tab === "orders" &&
        (orders.length
          ? orders.map((order) => <OrderCard key={order.id} order={order} />)
          : !ordersLoading && (
              <div className="empty-state">
                <h3>No orders yet</h3>
              </div>
            ))}
      {tab === "wishlist" &&
        (wished.length ? (
          <ProductRow
            title="Your wishlist"
            subtitle="Saved for later"
            products={wished}
            onOpen={openProduct}
            onAdd={add}
            wishlist={wishlist}
            toggleWish={toggleWish}
          />
        ) : (
          <div className="empty-state">
            <Heart size={28} />
            <h3>Nothing saved yet</h3>
            <p>Tap the heart on any product to save it here.</p>
          </div>
        ))}
      {tab === "profile" && (
        <section className="order-card">
          <div className="order-card-head">
            <div>
              <small>{user.email}</small>
              <strong>Delivery details</strong>
            </div>
            {!editing && (
              <Button kind="secondary" onClick={() => setEditing(true)}>
                Edit profile
              </Button>
            )}
          </div>
          {editing ? (
            <form
              className="form-grid"
              onSubmit={(event) => {
                event.preventDefault();
                void saveProfile();
              }}
            >
              <label>
                Full name
                <input
                  value={profile.name}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, name: e.target.value }))
                  }
                  required
                  minLength={2}
                />
              </label>
              <label>
                Mobile number
                <input
                  value={profile.phone}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, phone: e.target.value }))
                  }
                />
              </label>
              <label>
                City
                <input
                  value={profile.city}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, city: e.target.value }))
                  }
                />
              </label>
              <label className="wide">
                Street address
                <input
                  value={profile.address}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, address: e.target.value }))
                  }
                />
              </label>
              <div className="wide">
                <Button disabled={busy}>Save</Button>
              </div>
            </form>
          ) : (
            <div className="order-product" style={{ display: "block" }}>
              <p>{customer?.name ?? name}</p>
              <p>{customer?.phone ?? "No mobile number yet"}</p>
              <p>
                {[customer?.address, customer?.city]
                  .filter(Boolean)
                  .join(", ") ||
                  "No address saved yet — it’s saved when you place an order."}
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default function Storefront({
  products,
  settings,
  initialUser,
}: {
  products: Product[];
  settings: StoreSettings;
  initialUser: StoreUser;
}) {
  const router = useRouter();
  const byId = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );
  const [page, setPage] = useState<Page>("home");
  const [selectedId, setSelectedId] = useState(products[0]?.id ?? "");
  const [category, setCategory] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartItems, setCartItems] = useState<{ id: string; qty: number }[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [toast, setToast] = useState("");
  const [lastPage, setLastPage] = useState<Page>("home");
  const [user, setUser] = useState<StoreUser>(initialUser);
  const [customer, setCustomer] = useState<CustomerRecord>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [payTarget, setPayTarget] = useState<PayTarget | null>(null);
  const [recovering, setRecovering] = useState(false);
  const toastTimer = useRef<number | undefined>(undefined);
  const payTargetRef = useRef<PayTarget | null>(null);
  payTargetRef.current = payTarget;
  const cartCountRef = useRef(0);
  cartCountRef.current = cartItems.length;

  // Browser/phone Back button: each page change is a history entry, so Back
  // returns to the previous page of the store instead of leaving the site.
  useEffect(() => {
    // keep Next.js's own history marker (__NA) or it reloads the page on Back
    window.history.replaceState(
      { ...window.history.state, page: "home", selectedId: "", category: "" },
      "",
    );
    const onPop = (event: PopStateEvent) => {
      const st = event.state as {
        page?: Page;
        selectedId?: string;
        category?: string;
      } | null;
      let next: Page = st?.page ?? "home";
      if (next === "pay" && !payTargetRef.current) next = "account";
      // Checkout empties the cart once the order is placed, so Back from the payment
      // page lands on the account page, where the unpaid order can be resumed.
      if (
        next === "checkout" &&
        payTargetRef.current &&
        cartCountRef.current === 0
      )
        next = "account";
      if (st?.selectedId) setSelectedId(st.selectedId);
      if (st?.category !== undefined) setCategory(st.category);
      setPage(next);
      setMenuOpen(false);
      setSearchOpen(false);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // cart + wishlist live in this browser only
  useEffect(() => {
    try {
      setCartItems(JSON.parse(localStorage.getItem("szkc-cart") ?? "[]"));
      setWishlist(JSON.parse(localStorage.getItem("szkc-wishlist") ?? "[]"));
    } catch {
      /* ignore corrupt storage */
    }
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (hydrated) localStorage.setItem("szkc-cart", JSON.stringify(cartItems));
  }, [cartItems, hydrated]);
  useEffect(() => {
    if (hydrated)
      localStorage.setItem("szkc-wishlist", JSON.stringify(wishlist));
  }, [wishlist, hydrated]);

  useEffect(() => {
    // Arriving from the "reset password" email: open the new-password form.
    const supabase = supabaseBrowser(); // creating the client lets it read ?code= from the link
    const search = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const cleanUrl = (dropCode = false) => {
      const params = new URLSearchParams(window.location.search);
      params.delete("reset");
      if (dropCode) params.delete("code");
      const qs = params.toString();
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + (qs ? `?${qs}` : ""),
      );
    };
    const linkExpired = (why = "") => {
      setRecovering(false);
      setToast(
        `That reset link is invalid or has expired. Please request a new one.${why ? ` (${why})` : ""}`,
      );
      window.setTimeout(() => setToast(""), 15000);
    };

    if (
      search.get("reset") === "expired" ||
      hash.get("error_code") === "otp_expired" ||
      hash.get("error")
    ) {
      linkExpired(
        hash.get("error_description")?.replace(/\+/g, " ") ||
          hash.get("error_code") ||
          hash.get("error") ||
          "link rejected",
      );
      cleanUrl();
    } else if (
      hash.get("type") === "recovery" &&
      hash.get("access_token") &&
      hash.get("refresh_token")
    ) {
      // Link from the reset email: the tokens are in the address, so it works on any device.
      setRecovering(true);
      void supabase.auth
        .setSession({
          access_token: hash.get("access_token")!,
          refresh_token: hash.get("refresh_token")!,
        })
        .then(({ error }) => {
          if (error) linkExpired(error.message);
          cleanUrl();
        });
    } else if (search.get("reset") === "1" || search.has("code")) {
      // Same-browser (code) link, or the server route /auth/confirm.
      setRecovering(true);
      void supabase.auth.getSession().then(() => cleanUrl(true));
    }
    const { data } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === "PASSWORD_RECOVERY") setRecovering(true);
        setUser(
          session?.user
            ? { id: session.user.id, email: session.user.email ?? "" }
            : null,
        );
      },
    );
    return () => data.subscription.unsubscribe();
  }, []);

  const loadAccount = useCallback(async () => {
    if (!user) {
      setCustomer(null);
      setOrders([]);
      return;
    }
    setOrdersLoading(true);
    const supabase = supabaseBrowser();
    const [c, o] = await Promise.all([
      supabase
        .from("musical_customers")
        .select("name, phone, city, address, created_at")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("musical_orders")
        .select(
          "id, status, total, ordered_at, payment_method, musical_order_items(product_id, qty, unit_price), musical_payments(status, method, reference, detail, due_at)",
        )
        .order("ordered_at", { ascending: false })
        .limit(30),
    ]);
    setCustomer((c.data as CustomerRecord) ?? null);
    setOrders((o.data ?? []) as unknown as OrderRecord[]);
    setOrdersLoading(false);
  }, [user]);
  useEffect(() => {
    void loadAccount();
  }, [loadAccount]);

  const cart: CartLine[] = cartItems
    .map((item) => ({
      product: byId.get(item.id),
      qty: Math.min(item.qty, MAX_QTY, byId.get(item.id)?.stock ?? 0),
    }))
    .filter((line): line is CartLine => !!line.product && line.qty > 0);
  const count = cart.reduce((sum, line) => sum + line.qty, 0);

  const recent: PurchasedItem[] = useMemo(() => {
    const seen = new Set<string>();
    const list: PurchasedItem[] = [];
    for (const order of orders) {
      if (order.status === "Cancelled") continue;
      for (const item of order.musical_order_items) {
        const product = byId.get(item.product_id);
        if (product && !seen.has(product.id)) {
          seen.add(product.id);
          list.push({ product, date: order.ordered_at });
        }
      }
    }
    return list.slice(0, 4);
  }, [orders, byId]);

  useEffect(() => {
    if (!searchOpen && !menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    if (searchOpen) document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [searchOpen, menuOpen]);

  const selected = byId.get(selectedId) ?? products[0];
  const searchResults = query.trim()
    ? products
        .filter((product) =>
          `${product.brand} ${product.name} ${product.category} ${product.type}`
            .toLowerCase()
            .includes(query.toLowerCase()),
        )
        .slice(0, 6)
    : products.slice(0, 5);

  const say = (text: string, ms = 2400) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), ms);
  };
  const startPayment = (target: PayTarget) => {
    setPayTarget(target);
    navigate("pay");
  };
  const navigate = (
    next: Page,
    extra: { selectedId?: string; category?: string } = {},
  ) => {
    setLastPage(page);
    setPage(next);
    setMenuOpen(false);
    window.history.pushState(
      {
        ...window.history.state,
        page: next,
        selectedId: extra.selectedId ?? selectedId,
        category: extra.category ?? category,
      },
      "",
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const browse = (nextCategory = "") => {
    setCategory(nextCategory);
    navigate("browse", { category: nextCategory });
  };
  const openProduct = (product: Product) => {
    setSelectedId(product.id);
    navigate("product", { selectedId: product.id });
    setSearchOpen(false);
    setQuery("");
  };
  const add = (product: Product) => {
    if (!product.stock)
      return say(`${product.name} is currently out of stock.`);
    const inCart = cartItems.find((item) => item.id === product.id)?.qty ?? 0;
    if (inCart >= Math.min(MAX_QTY, product.stock))
      return say(`You already have the maximum available of ${product.name}.`);
    setCartItems((current) =>
      current.some((item) => item.id === product.id)
        ? current.map((item) =>
            item.id === product.id ? { ...item, qty: item.qty + 1 } : item,
          )
        : [...current, { id: product.id, qty: 1 }],
    );
    say(`${product.name} added to your cart`, 2200);
  };
  const toggleWish = (id: string) =>
    setWishlist((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  const update = (id: string, qty: number) =>
    setCartItems((current) =>
      qty <= 0
        ? current.filter((item) => item.id !== id)
        : current.map((item) =>
            item.id === id
              ? {
                  ...item,
                  qty: Math.min(qty, MAX_QTY, byId.get(id)?.stock ?? qty),
                }
              : item,
          ),
    );
  const signOut = async () => {
    await supabaseBrowser().auth.signOut();
    setUser(null);
    navigate("home");
    router.refresh();
  };

  return (
    <Catalog.Provider value={{ products, byId, settings }}>
      <div className="storefront">
        <div className="announcement">
          <span>
            Free nationwide shipping on orders over{" "}
            {formatPeso(settings.freeShippingMin)}
          </span>
          <a
            href="/admin"
            style={{
              color: "inherit",
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Store size={12} /> Store admin
          </a>
        </div>
        <header className="store-header">
          <div className="header-inner">
            <button
              className="mobile-menu"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Menu"
            >
              {menuOpen ? <X /> : <Menu />}
            </button>
            <button className="logo-button" onClick={() => navigate("home")}>
              <BrandMark />
            </button>
            <nav className={menuOpen ? "open" : ""}>
              <button onClick={() => navigate("home")}>Home</button>
              <button onClick={() => browse("Guitars")}>Instruments</button>
              <button onClick={() => browse("Strings")}>Strings</button>
              <button onClick={() => browse("Amps & Effects")}>
                Amps & effects
              </button>
              <button onClick={() => browse("Accessories")}>
                Parts & accessories
              </button>
            </nav>
            <div className="header-actions">
              <button onClick={() => setSearchOpen(true)} aria-label="Search">
                <Search />
              </button>
              <button onClick={() => navigate("account")} aria-label="Account">
                <CircleUserRound />
              </button>
              <button
                className="cart-button"
                onClick={() => navigate("cart")}
                aria-label="Cart"
              >
                <ShoppingBag />
                {count > 0 && <span>{count}</span>}
              </button>
            </div>
          </div>
        </header>

        {recovering && (
          <ResetPasswordPanel
            onDone={() => {
              setRecovering(false);
              say("Password updated. You’re signed in.");
            }}
          />
        )}

        <main>
          {page === "home" && (
            <Home
              browse={browse}
              openProduct={openProduct}
              add={add}
              wishlist={wishlist}
              toggleWish={toggleWish}
              recent={recent}
            />
          )}
          {page === "browse" && (
            <Browse
              key={category}
              initialCategory={category}
              openProduct={openProduct}
              add={add}
              wishlist={wishlist}
              toggleWish={toggleWish}
            />
          )}
          {page === "product" && selected && (
            <ProductPage
              product={selected}
              goBack={() =>
                navigate(lastPage === "product" ? "browse" : lastPage)
              }
              add={add}
              openProduct={openProduct}
              wishlist={wishlist}
              toggleWish={toggleWish}
            />
          )}
          {page === "cart" && (
            <Cart
              signedIn={!!user}
              cart={cart}
              update={update}
              remove={(id) =>
                setCartItems((current) =>
                  current.filter((item) => item.id !== id),
                )
              }
              checkout={() => navigate("checkout")}
              browse={() => browse()}
              openProduct={openProduct}
              add={add}
              recent={recent}
            />
          )}
          {page === "checkout" && (
            <Checkout
              cart={cart}
              user={user}
              customer={customer}
              onAuth={() => void loadAccount()}
              onPlaced={() => {
                setCartItems([]);
                void loadAccount();
              }}
              onViewOrders={() => navigate("account")}
              onPay={startPayment}
            />
          )}
          {page === "pay" && payTarget && (
            <PaymentScreen
              key={payTarget.id}
              target={payTarget}
              onPaid={() => void loadAccount()}
              onSwitched={() => void loadAccount()}
              onViewOrders={() => navigate("account")}
              onShop={() => browse()}
            />
          )}
          {page === "account" && (
            <Account
              onPay={startPayment}
              user={user}
              customer={customer}
              orders={orders}
              ordersLoading={ordersLoading}
              wishlist={wishlist}
              openProduct={openProduct}
              add={add}
              toggleWish={toggleWish}
              onAuth={() => void loadAccount()}
              reload={() => void loadAccount()}
              signOut={() => void signOut()}
            />
          )}
        </main>

        <footer>
          <div>
            <BrandMark />
            <p>Helping Filipino musicians find their sound since 2004.</p>
          </div>
          <div>
            <strong>Shop</strong>
            <button onClick={() => browse("Guitars")}>Instruments</button>
            <button onClick={() => browse("Strings")}>Strings</button>
            <button onClick={() => browse("Accessories")}>Accessories</button>
          </div>
          <div>
            <strong>Support</strong>
            <button>Delivery & pickup</button>
            <button>Returns & warranty</button>
            <button>Contact us</button>
          </div>
          <div>
            <strong>Visit SZKC</strong>
            <span>Manila, Philippines</span>
            <span>Mon–Sat · 9 AM–7 PM</span>
          </div>
        </footer>

        {searchOpen && (
          <div
            className="search-overlay"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setSearchOpen(false);
            }}
          >
            <div className="search-panel">
              <div className="search-input">
                <Search />
                <input
                  autoFocus
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search guitars, strings, brands..."
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && searchResults[0])
                      openProduct(searchResults[0]);
                  }}
                />
                <button
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                >
                  <X />
                </button>
              </div>
              <div className="search-label">
                {query
                  ? `${searchResults.length} suggestions`
                  : "Popular right now"}
              </div>
              {searchResults.map((product) => (
                <button
                  className="search-result"
                  key={product.id}
                  onClick={() => openProduct(product)}
                >
                  <ProductVisual product={product} />
                  <span>
                    <small>
                      {product.brand} · {product.type}
                    </small>
                    <strong>{product.name}</strong>
                    <em>{formatPeso(product.price)}</em>
                  </span>
                  <ArrowRight />
                </button>
              ))}
            </div>
          </div>
        )}
        {toast && (
          <div className="store-toast">
            <Check size={16} /> {toast}
          </div>
        )}
      </div>
    </Catalog.Provider>
  );
}
