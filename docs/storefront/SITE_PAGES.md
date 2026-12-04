# Site pages: contact, privacy, terms, customer service

The storefront can link to four informational pages. None of those pages exist
yet, so the links are switched off. Nothing on the site points to a missing
page.

## The four keys

| Key | What it controls |
| --- | --- |
| `contact` | The "Need help?" block on order pages (Contact and Returns & Exchanges links) |
| `privacy` | The "Privacy Policy" link in the sign-up consent sentence |
| `terms` | The "Terms of Use" link in the sign-up consent sentence |
| `customerService` | The "Got questions?" block at the bottom of the account pages |

All four ship empty. While a key is empty:

- the sign-up sentence still reads "By creating an account, you agree to ...
  Privacy Policy and Terms of Use." but as plain text, not links
- the "Got questions?" block is hidden
- the "Need help?" block on order pages is hidden

## Turning a link on

1. Build the page first (it must open in the browser at its address).
2. Open `apps/storefront/src/lib/content/site-pages.ts`.
3. Set the key to the page's path, for example:

   ```ts
   export const sitePages: Record<SitePageKey, string | null> = {
     contact: "/contact",
     privacy: "/privacy",
     terms: "/terms",
     customerService: "/customer-service",
   }
   ```

Only paths that start with a single `/` are accepted. A full web address
(`https://...`) or a blank value is ignored and the link stays off.

## Still to do

- The pages themselves still need to be built.
- The site footer does not link to these pages yet; add them there once they
  exist.
