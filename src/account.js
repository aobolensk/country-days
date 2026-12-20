import { formatDateRange } from "./dates.js"
import { byId, showToast } from "./ui.js"

let syncStatus = {}

export function setupAccount(syncEngine) {
  byId("syncButton").addEventListener("click", () => {
    if (syncStatus.connected) {
      syncEngine.sync()
    } else {
      syncEngine.connect()
    }
  })
  byId("signOutButton").addEventListener("click", () => {
    syncEngine.disconnect().catch((error) => showToast(error.message))
  })
  byId("automaticSyncInput").addEventListener("change", () => {
    syncEngine.setAutomatic(byId("automaticSyncInput").checked).catch((error) => showToast(error.message))
  })
}

export function renderSyncStatus(status, syncEngine) {
  syncStatus = status
  const busy = status.connecting || status.syncing
  byId("syncButton").hidden = !status.configured
  byId("syncButton").disabled = busy || !status.configured || (!status.ready && !status.error)
  let syncMessage
  if (status.connecting) {
    byId("syncButton").textContent = "Connecting..."
    syncMessage = "Signing in..."
  } else if (status.syncing) {
    byId("syncButton").textContent = "Syncing..."
    syncMessage = "Syncing with your storage account..."
  } else {
    byId("syncButton").textContent = status.connected ? "Sync now" : `Reconnect ${status.providerName}`
    if (!status.connected) {
      syncMessage = "Reconnect your storage account to sync."
    } else if (status.lastSyncedAt) {
      syncMessage = `Last synced ${new Date(status.lastSyncedAt).toLocaleString()}.`
    } else {
      syncMessage = "Ready to sync."
    }
    if (status.pending) {
      syncMessage += " Changes are waiting to sync."
    }
  }
  byId("syncStatus").textContent = status.error || syncMessage
  byId("signOutButton").disabled = status.connecting
  byId("automaticSyncInput").disabled = !status.signedIn
  byId("automaticSyncInput").checked = status.automatic
  byId("settingsEmail").textContent = status.email
  byId("settingsProvider").textContent = status.providerName
  let accountMessage = ""
  if (status.connecting) {
    accountMessage = "Signing in..."
  } else if (!status.providers.some((provider) => provider.configured)) {
    accountMessage = "Sign-in is not configured for this site."
  } else if (!status.providers.some((provider) => provider.ready)) {
    accountMessage = "Loading sign-in..."
  }
  byId("accountStatus").textContent = status.error || accountMessage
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
    button.textContent = !provider.ready && provider.error ? `Retry ${provider.name}` : provider.signInLabel
  }
  renderAccountNavigation()
}

function renderAccountNavigation() {
  byId("accountLink").hidden = !syncStatus.providers?.some((provider) => provider.configured)
  byId("accountLabel").textContent = syncStatus.signedIn ? syncStatus.email || "Account" : "Sign in"
  byId("accountLink").href = syncStatus.signedIn ? "#settings" : "#account"
  byId("accountLink").title = syncStatus.signedIn ? "Account settings" : "Sign in"
  byId("accountAttention").hidden = !syncStatus.signedIn || !(syncStatus.error
    || !syncStatus.connected || syncStatus.pending || !byId("syncConflicts").hidden)
}

export async function renderSyncConflicts(syncEngine) {
  const conflicts = await syncEngine.getConflicts()
  byId("syncConflicts").hidden = !conflicts.length
  byId("syncConflictList").replaceChildren()
  for (const conflict of conflicts) {
    const group = document.createElement("div")
    group.className = "sync-conflict"
    const title = document.createElement("h3")
    const live = conflict.versions.find((version) => version.record)
    title.textContent = `${live.record.country}, ${formatDateRange(live.record)}`
    group.append(title)
    for (const version of conflict.versions) {
      const option = document.createElement("div")
      option.className = "sync-version"
      const details = document.createElement("p")
      details.textContent = version.record
        ? `${version.record.country}, ${formatDateRange(version.record)}${version.record.notes ? `\n${version.record.notes}` : ""}`
        : "Deleted on another device"
      const button = document.createElement("button")
      button.type = "button"
      button.className = "button secondary compact"
      button.textContent = version.record ? "Keep this version" : "Keep deletion"
      button.addEventListener("click", async () => {
        button.disabled = true
        try {
          await syncEngine.resolveConflict(conflict, version)
        } catch (error) {
          button.disabled = false
          showToast(error.message || "Could not resolve this conflict.")
        }
      })
      option.append(details, button)
      group.append(option)
    }
    byId("syncConflictList").append(group)
  }
  renderAccountNavigation()
}
