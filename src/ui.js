import { language, setLanguage, t } from "./i18n.js"

export const byId = (id) => document.getElementById(id)

export function element(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text != null) node.textContent = text
  return node
}

let toastTimer

export function showToast(message) {
  const toast = byId("toast")
  clearTimeout(toastTimer)
  toast.textContent = message
  toast.hidden = false
  toastTimer = setTimeout(() => { toast.hidden = true }, 4200)
}

function collectLabels() {
  const labels = new Map()
  const templates = Array.from(document.querySelectorAll("template"), (item) => item.content)
  for (const root of [document.body, ...templates]) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node = walker.currentNode
      if (node.data.trim()) labels.set(node, node.data)
    }
    for (const name of ["aria-label", "placeholder", "title"]) {
      for (const node of root.querySelectorAll(`[${name}]`)) {
        const attr = node.getAttributeNode(name)
        labels.set(attr, attr.value)
      }
    }
  }
  return labels
}

export function setupLanguage(onChange) {
  const select = byId("languageSelect")
  const storageKey = "country-days-language"
  // Capture only the original markup, before any stays or notes are rendered.
  const labels = collectLabels()
  const build = byId("buildCommit")

  function apply() {
    document.documentElement.lang = language
    select.value = language
    if (build.dataset.commit) build.title = t("Deployed commit {commit}", { commit: build.dataset.commit })
    for (const [node, source] of labels) {
      const key = source.trim()
      node.nodeValue = source.replace(key, () => t(key))
    }
  }

  try {
    setLanguage(localStorage.getItem(storageKey))
  } catch {
    // Storage can be disabled.
  }
  apply()
  select.addEventListener("change", () => {
    setLanguage(select.value)
    try {
      localStorage.setItem(storageKey, language)
    } catch {
      // The language still applies to this tab.
    }
    apply()
    onChange()
  })
}
