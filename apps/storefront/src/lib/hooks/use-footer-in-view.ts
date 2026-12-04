import { useEffect, useState } from "react"

/**
 * True while the page footer is (partly) in the viewport. Used to hide
 * fixed bars that would otherwise cover the end of the page.
 */
export const useFooterInView = () => {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const footer = document.querySelector("footer")
    if (!footer || typeof IntersectionObserver === "undefined") {
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting)
    })
    observer.observe(footer)
    return () => observer.disconnect()
  }, [])

  return visible
}
