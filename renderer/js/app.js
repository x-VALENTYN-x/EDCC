// js/app.js
// Core initialisatie, globale Commander-state en opstart-bootstrap
// v12: Duplicate Escape listener removed so modals.js manages modal close priority cleanly.

const DEFAULT_PROFILE = {
  cmdrName: "UNKNOWN",
  credits: 0,
  ppPower: "None",
  ppMerits: 0,
  ppRank: 0,
  rankImp: "None",
  rankFed: "None"
};

let profile = loadProfile();
let currentFleetSort = "name";

function loadProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem('ed_profile'));
    if (saved && typeof saved === 'object') {
      return { ...DEFAULT_PROFILE, ...saved };
    }
  } catch (e) {}
  return { ...DEFAULT_PROFILE };
}

function saveProfile() {
  try {
    localStorage.setItem('ed_profile', JSON.stringify(profile));
  } catch (e) {}
}

document.addEventListener('DOMContentLoaded', () => {
  profile = loadProfile();

  if (typeof edSettings !== 'undefined' && typeof applyTheme === 'function') {
    applyTheme(edSettings.theme, edSettings.subtheme);
  }

  if (typeof showView === 'function') {
    showView('dashboard', document.getElementById('navDash'));
  }

  if (typeof updateHeader === 'function') {
    updateHeader();
  }
});
