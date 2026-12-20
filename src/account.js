import { formatDateRange } from "./dates.js"
import { locale, t } from "./i18n.js"
import { countryName } from "./places.js"
import { byId, element, showToast } from "./ui.js"

let syncStatus = {}
let conflicts = []

export function setupAccount(syncEngine) {
  byId("syncButton").addEventListener("click", () => {
    if (syncStatus.connected) {
      syncEngine.sync()
    } else {
      syncEngine.connect()
    }
  })
  byId("signOutButton").addEventListener("click", () => {
    syncEngine.disconnect().catch((error) => showToast(t(error.message)))
  })
  byId("automaticSyncInput").addEventListener("change", () => {
    syncEngine.setAutomatic(byId("automaticSyncInput").checked).catch((error) => showToast(t(error.message)))
  })
}

export function renderSyncStatus(status, syncEngine) {
  syncStatus = status
  byId("automaticSyncInput").checked = status.automatic
  renderAccount(syncEngine)
}

export function refreshAccountLanguage(syncEngine) {
  if (!syncStatus.providers) return
  renderAccount(syncEngine)
  renderConflicts(syncEngine)
}

function renderAccount(syncEngine) {
  const status = syncStatus
  byId("accountPage").hidden = status.signedIn || !status.providers.some((provider) => provider.configured)
  byId("accountDetails").hidden = !status.signedIn
  byId("syncSettings").hidden = !status.signedIn
  const busy = status.connecting || status.syncing
  const syncButton = byId("syncButton")
  syncButton.hidden = !status.configured
  syncButton.disabled = busy || !status.configured || (!status.ready && !status.error)
  let accountMessage = status.providers.some((provider) => provider.ready) ? "" : t("Loading sign-in...")
  let syncMessage
  if (status.connecting) {
    syncButton.textContent = t("Connecting...")
    syncMessage = t("Signing in...")
    accountMessage = syncMessage
  } else if (status.syncing) {
    syncButton.textContent = t("Syncing...")
    syncMessage = t("Syncing with your storage account...")
  } else {
    syncButton.textContent = status.connected ? t("Sync now") : t("Reconnect {provider}", { provider: status.providerName })
    if (!status.connected) {
      syncMessage = t("Reconnect your storage account to sync.")
    } else if (status.lastSyncedAt) {
      syncMessage = t("Last synced {date}.", { date: new Date(status.lastSyncedAt).toLocaleString(locale) })
    } else {
      syncMessage = t("Ready to sync.")
    }
    if (status.pending) {
      syncMessage += " " + t("Changes are waiting to sync.")
    }
  }
  const failure = status.error?.match(/^Google Drive could not sync \((\d+)\)/)
  const error = failure
    ? t("Google Drive could not sync ({code}). Local changes remain saved. Try again when Drive access is available.", { code: failure[1] })
    : t(status.error)
  byId("syncStatus").textContent = error || syncMessage
  byId("accountStatus").textContent = error || accountMessage
  byId("signOutButton").disabled = status.connecting
  byId("automaticSyncInput").disabled = !status.signedIn
  byId("settingsEmail").textContent = status.email
  byId("settingsProvider").textContent = status.providerName
  for (const provider of status.providers) {
    let button = document.getElementById(`provider-${provider.id}`)
    if (!button) {
      button = document.createElement("button")
      button.id = `provider-${provider.id}`
      button.type = "button"
      button.className = "button secondary"
      button.addEventListener("click", async () => {
        if (await syncEngine.connect(provider.id)) {
          window.location.hash = "#settings"
        }
      })
      byId("providerOptions").append(button)
    }
    button.hidden = !provider.configured
    button.disabled = busy || !provider.configured || (!provider.ready && !provider.error)
    button.textContent = !provider.ready && provider.error ? t("Retry {provider}", { provider: provider.name }) : t(provider.signInLabel)
  }
  renderAccountNavigation()
}

function renderAccountNavigation() {
  const { signedIn, connected, pending, error } = syncStatus
  byId("syncConflicts").hidden = !signedIn || !conflicts.length
  const email = signedIn && syncStatus.email
  byId("accountLabel").hidden = !email
  byId("accountLabel").textContent = email || ""
  const needsAttention = error || !connected || pending || conflicts.length
  byId("accountAttention").hidden = !signedIn || !needsAttention
}

export async function renderSyncConflicts(syncEngine) {
  conflicts = await syncEngine.getConflicts()
  renderConflicts(syncEngine)
  renderAccountNavigation()
}

function conflictLabel(record) {
  return `${countryName(record.country)}, ${formatDateRange(record)}`
}

function renderConflicts(syncEngine) {
  byId("syncConflictList").replaceChildren()
  for (const conflict of conflicts) {
    const group = element("div", "sync-conflict")
    const live = conflict.versions.find((version) => version.record)
    group.append(element("h3", "", conflictLabel(live.record)))
    for (const version of conflict.versions) {
      const { record } = version
      const option = element("div", "sync-version")
      const details = element("p", "", record ? conflictLabel(record) : t("Deleted on another device"))
      if (record?.notes) details.append("\n" + record.notes)
      const button = element("button", "button secondary compact", record ? t("Keep this version") : t("Keep deletion"))
      button.type = "button"
      button.addEventListener("click", async () => {
        button.disabled = true
        try {
          await syncEngine.resolveConflict(conflict, version)
        } catch (error) {
          button.disabled = false
          showToast(t(error.message || "Could not resolve this conflict."))
        }
      })
      option.append(details, button)
      group.append(option)
    }
    byId("syncConflictList").append(group)
  }
}
