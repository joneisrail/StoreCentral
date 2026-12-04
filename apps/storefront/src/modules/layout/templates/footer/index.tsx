import { listCategories } from "@lib/data/categories";
import { listCollections } from "@lib/data/collections";
import { fetchFamilyCounts } from "@lib/data/fragrance-counts";
import { FRAGRANCE_FAMILIES, familyHref } from "@lib/fragrance-families";
import { getFooterTrustItems } from "@lib/content/footer";
import { footerCategories } from "@lib/util/footer-categories";
import { buildNavModel, type NavLink } from "@lib/util/nav-model";
import { getStoreName } from "@lib/util/store-name";
import { Text } from "@modules/common/components/ui";

import Image from "next/image";
import LocalizedClientLink from "@modules/common/components/localized-client-link";

const MAX_FAMILY_LINKS = 6;

const linkClass =
  "inline-flex min-h-[44px] items-center text-charcoal underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep";

function Column({
  title,
  links,
  testId,
}: {
  title: string;
  links: NavLink[];
  testId: string;
}) {
  if (links.length === 0) return null;

  return (
    <div className="border-t border-line pt-4" data-testid={testId}>
      <h2 className="txt-compact-xsmall-plus mb-2 uppercase tracking-widest text-gold-deep">
        {title}
      </h2>
      <ul className="flex flex-col">
        {links.map((l) => (
          <li key={`${l.href}-${l.label}`}>
            <LocalizedClientLink href={l.href} className={linkClass}>
              {l.label}
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function Footer() {
  const { collections } = await listCollections({
    fields: "*products",
  });
  const allCategories = await listCategories();
  const productCategories = footerCategories(allCategories);
  const nav = buildNavModel(allCategories);
  const storeName = getStoreName();
  const trustItems = getFooterTrustItems();

  const newArrivals = nav.primary.find((l) => l.label === "New Arrivals");
  const shopLinks: NavLink[] = [{ label: "Shop all", href: "/store" }];
  if (newArrivals) shopLinks.push({ label: "New arrivals", href: newArrivals.href });
  // buildNavModel falls back to /store when there is no brands category.
  if (nav.brandsHref !== "/store") {
    shopLinks.push({ label: "Brands", href: nav.brandsHref });
  }

  const fragranceLinks: NavLink[] = [
    { label: "Fragrance families", href: "/fragrance" },
    { label: "Fragrance finder", href: "/fragrance/finder" },
  ];
  const familyCounts = await fetchFamilyCounts();
  if (familyCounts.ok) {
    FRAGRANCE_FAMILIES.filter((f) => (familyCounts.counts[f.label] ?? 0) > 0)
      .slice(0, MAX_FAMILY_LINKS)
      .forEach((f) =>
        fragranceLinks.push({ label: f.label, href: familyHref(f.slug) })
      );
  }

  const accountLinks: NavLink[] = [
    { label: "My account", href: "/account" },
    { label: "Orders", href: "/account/orders" },
    { label: "Wishlist", href: "/account/wishlist" },
    { label: "Cart", href: "/cart" },
  ];

  const categoryLinks: NavLink[] = [];
  for (const c of productCategories ?? []) {
    categoryLinks.push({ label: c.name, href: `/categories/${c.handle}` });
    for (const child of c.category_children ?? []) {
      categoryLinks.push({
        label: child.name,
        href: `/categories/${child.handle}`,
      });
    }
  }

  const collectionLinks: NavLink[] = (collections ?? [])
    .slice(0, 6)
    .map((c) => ({ label: c.title, href: `/collections/${c.handle}` }));

  return (
    <footer
      data-site-footer
      className="w-full border-t border-line bg-paper text-charcoal"
    >
      <div className="content-container flex w-full flex-col">
        {trustItems.length > 0 && (
          <ul
            className="grid grid-cols-2 gap-x-8 gap-y-4 border-y border-line py-6 small:grid-cols-4"
            data-testid="footer-trust"
          >
            {trustItems.map((item) => (
              <li
                key={item}
                className="txt-compact-xsmall-plus uppercase tracking-widest text-warm-grey"
              >
                {item}
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-10 py-12 small:flex-row small:gap-16 small:py-16">
          <div className="shrink-0">
            <LocalizedClientLink
              href="/"
              className="inline-flex min-h-[44px] items-center text-charcoal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep"
              data-testid="footer-store-link"
            >
              <Image
                src="/brand/logo-gold.png"
                alt=""
                width={480}
                height={313}
                sizes="74px"
                className="h-12 w-auto shrink-0"
              />
              <span className="sr-only">{storeName}</span>
            </LocalizedClientLink>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-x-8 gap-y-10 small:grid-cols-4">
            <Column title="Shop" links={shopLinks} testId="footer-shop" />
            <Column
              title="Fragrance"
              links={fragranceLinks}
              testId="footer-fragrance"
            />
            <Column
              title="Account"
              links={accountLinks}
              testId="footer-account"
            />
            <Column
              title="Categories"
              links={categoryLinks}
              testId="footer-categories"
            />
            <Column
              title="Collections"
              links={collectionLinks}
              testId="footer-collections"
            />
          </div>
        </div>
        <div className="flex w-full justify-between border-t border-line py-6 text-charcoal">
          <Text className="txt-compact-small">
            © {new Date().getFullYear()} {storeName}. All rights reserved.
          </Text>
        </div>
      </div>
    </footer>
  );
}
