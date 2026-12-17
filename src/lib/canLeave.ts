import { unsavedHolds } from "./unsavedHolds"

/**
 * Whether the page can reload without losing anything: no component holds unsaved work and no
 * `beforeunload` guard objects. Unlike a `beforeunload` guard, a hold never makes the browser ask
 * before closing the tab.
 */
export function canLeave() {
  if (unsavedHolds.size) return false
  const leaving = new Event("beforeunload", { cancelable: true })
  window.dispatchEvent(leaving)
  return !leaving.defaultPrevented
}
