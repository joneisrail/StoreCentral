export type TrustItem = { title: string; text?: string }

export const productPageContent: { trustItems: TrustItem[] } = {
  trustItems: [],
}

const MAX_TRUST_ITEMS = 4

export const getTrustItems = (
  items: TrustItem[] = productPageContent.trustItems
): TrustItem[] => {
  const result: TrustItem[] = []
  for (const item of items) {
    const title = item.title?.trim()
    if (!title) {
      continue
    }
    const text = item.text?.trim()
    result.push(text ? { title, text } : { title })
    if (result.length === MAX_TRUST_ITEMS) {
      break
    }
  }
  return result
}
