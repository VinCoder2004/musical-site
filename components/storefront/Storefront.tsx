"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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
  Filter,
  Heart,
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
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { formatPeso, type Product, type StoreSettings } from "@/lib/types";
import "./storefront.css";

type Page = "home" | "browse" | "product" | "cart" | "checkout" | "account";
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
  settings: { freeShippingMin: 5000, shippingFee: 250, storeName: "SZKC" },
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
  return (
    <div
      className={`product-visual ${large ? "large" : ""}`}
      style={{ "--product-color": product.color } as React.CSSProperties}
    >
      <span className="visual-brand">{product.brand}</span>
      <Music2 className="visual-icon" />
      <span className="visual-model">{product.model}</span>
      <small>{glyph}</small>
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
            onClick={(event) => {
              event.stopPropagation();
              onAdd();
            }}
            aria-label={`Add ${product.name} to cart`}
          >
            {soldOut ? "Sold out" : <ShoppingBag size={16} />}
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
        (!rating || item.rating >= 4.8),
    );
    return [...items].sort((a, b) =>
      sort === "Price: Low to high"
        ? a.price - b.price
        : sort === "Price: High to low"
          ? b.price - a.price
          : sort === "Top rated"
            ? b.rating - a.rating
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
  const [gallery, setGallery] = useState(0);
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
            <span className="gallery-count">{gallery + 1} / 3</span>
          </div>
          <div className="gallery-thumbs">
            {[0, 1, 2].map((index) => (
              <button
                key={index}
                className={gallery === index ? "active" : ""}
                onClick={() => setGallery(index)}
              >
                <ProductVisual product={product} />
              </button>
            ))}
          </div>
        </div>
        <div className="product-info">
          <span className="brand-pill">{product.brand}</span>
          <h1>{product.name}</h1>
          <div className="detail-rating">
            <Rating value={product.rating} reviews={product.reviews} />
            <span>•</span>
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

function Cart({
  cart,
  update,
  remove,
  checkout,
  browse,
  openProduct,
  add,
  recent,
}: {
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
              Proceed to checkout <ArrowRight size={16} />
            </Button>
            <p>
              <ShieldCheck size={14} /> Secure checkout • GCash, cards & cash on
              delivery
            </p>
          </aside>
        </div>
      )}
      <RecentPurchasesStrip items={recent} onOpen={openProduct} onAdd={add} />
    </div>
  );
}

function AuthPanel({ reason, onDone }: { reason: string; onDone: () => void }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const supabase = supabaseBrowser();
    if (mode === "in") {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: form.email.trim(),
        password: form.password,
      });
      setBusy(false);
      if (signInError)
        return setError(
          "We couldn’t sign you in. Check your email and password.",
        );
      onDone();
    } else {
      if (form.name.trim().length < 2) {
        setBusy(false);
        return setError("Please enter your name.");
      }
      if (form.password.length < 8) {
        setBusy(false);
        return setError("Use a password with at least 8 characters.");
      }
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: form.email.trim(),
        password: form.password,
        options: { data: { full_name: form.name.trim() } },
      });
      setBusy(false);
      if (signUpError)
        return setError(
          "We couldn’t create that account. Try a different email or sign in.",
        );
      if (data.session) onDone();
      else
        setNotice(
          "Almost there — check your email to confirm your account, then sign in.",
        );
    }
  }

  return (
    <div className="checkout-success store-container" style={{ maxWidth: 440 }}>
      <span>
        <CircleUserRound size={30} />
      </span>
      <h1>{mode === "in" ? "Sign in" : "Create your account"}</h1>
      <p>{reason}</p>
      <form
        onSubmit={submit}
        className="form-grid"
        style={{ textAlign: "left", width: "100%" }}
      >
        {mode === "up" && (
          <label className="wide">
            Full name
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              autoComplete="name"
              required
            />
          </label>
        )}
        <label className="wide">
          Email
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            autoComplete="email"
            required
          />
        </label>
        <label className="wide">
          Password
          <input
            type="password"
            value={form.password}
            onChange={(e) =>
              setForm((f) => ({ ...f, password: e.target.value }))
            }
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            required
          />
        </label>
        {error && (
          <p
            className="wide"
            role="alert"
            style={{ color: "#B91C1C", fontSize: 13 }}
          >
            {error}
          </p>
        )}
        {notice && (
          <p
            className="wide"
            role="status"
            style={{ color: "#1F7A73", fontSize: 13 }}
          >
            {notice}
          </p>
        )}
        <div className="wide">
          <Button disabled={busy}>
            {busy
              ? "Please wait…"
              : mode === "in"
                ? "Sign in"
                : "Create account"}
          </Button>
        </div>
      </form>
      <button
        className="text-action"
        onClick={() => {
          setMode(mode === "in" ? "up" : "in");
          setError("");
          setNotice("");
        }}
      >
        {mode === "in"
          ? "New here? Create an account"
          : "Already have an account? Sign in"}
      </button>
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
}: {
  cart: CartLine[];
  user: StoreUser;
  customer: CustomerRecord;
  onAuth: () => void;
  onPlaced: () => void;
  onViewOrders: () => void;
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
        <span>
          <Check size={34} />
        </span>
        <h1>Order received</h1>
        <p>
          Thank you! Your order <strong>{placed.id}</strong> (
          {formatPeso(placed.total)}) is being processed. We’ll contact you with
          payment and delivery details.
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
    const result = data as { order_id: string; total: number };
    setPlaced({ id: result.order_id, total: Number(result.total) });
    onPlaced();
    router.refresh();
  }

  const set =
    (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [key]: event.target.value }));
  const payments = [
    {
      id: "GCash",
      title: "GCash",
      note: "We’ll send a payment link after confirming your order",
      icon: <span className="gcash">G</span>,
    },
    {
      id: "Credit/Debit Card",
      title: "Credit or debit card",
      note: "Pay securely via a payment link — no card details here",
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
          <p
            role="alert"
            style={{ color: "#B91C1C", fontSize: 13, marginTop: 12 }}
          >
            {error}
          </p>
        )}
        <button type="submit" hidden />
      </form>
      <aside className="order-summary checkout-summary">
        <h2>Your order</h2>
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
          {busy ? "Placing order…" : "Place order"}
        </Button>
        <p>
          <ShieldCheck size={14} /> Prices are confirmed by SZKC when you place
          the order
        </p>
      </aside>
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
};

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
}: {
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

  async function cancel(id: string) {
    setBusy(true);
    const { error } = await supabaseBrowser().rpc("musical_cancel_my_order", {
      p_order_id: id,
    });
    setBusy(false);
    setMessage(error ? friendlyError(error) : `Order ${id} was cancelled.`);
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
      <div
        className="order-product"
        style={{ justifyContent: "space-between" }}
      >
        <strong>Total {formatPeso(Number(order.total))}</strong>
        {order.status === "Processing" && (
          <Button
            kind="secondary"
            disabled={busy}
            onClick={() => void cancel(order.id)}
          >
            Cancel order
          </Button>
        )}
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
        <p
          role="status"
          style={{ margin: "12px 0", fontSize: 13, color: "#1F7A73" }}
        >
          {message}
        </p>
      )}
      {ordersLoading && (
        <p style={{ margin: "12px 0", fontSize: 13, color: "#6B7280" }}>
          Loading your orders…
        </p>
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
    const { data } = supabaseBrowser().auth.onAuthStateChange(
      (_event, session) => {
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
          "id, status, total, ordered_at, payment_method, musical_order_items(product_id, qty, unit_price)",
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
    window.setTimeout(() => setToast(""), ms);
  };
  const navigate = (next: Page) => {
    setLastPage(page);
    setPage(next);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const browse = (nextCategory = "") => {
    setCategory(nextCategory);
    navigate("browse");
  };
  const openProduct = (product: Product) => {
    setSelectedId(product.id);
    navigate("product");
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
            />
          )}
          {page === "account" && (
            <Account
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
