import SignedOutAccount from "@modules/account/templates/signed-out"

// Signed-in sub-routes (orders, profile, addresses, wishlist) live under
// @dashboard and have no counterpart in this slot. The layout renders this slot
// when nobody is signed in, so a signed-out hard load of any of them lands on
// the sign-in view instead of a blank page.
export default function LoginDefault() {
  return <SignedOutAccount />
}
