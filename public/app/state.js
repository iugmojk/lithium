// État partagé entre les modules : un objet unique, car un module ne peut pas
// réaffecter une variable importée.

export const state = {
  toolsReady: false,
  isBusy: false,
  queuePaused: false,
  // Arrêt demandé : la conversion en cours est annulée et la file s'arrête.
  queueStopRequested: false,
  currentHistoryPreview: null,
  currentPreviewMode: "source",
  queue: [],
  currentDuration: null,
  currentTools: {},
  activeQueueId: null,
  activeProfileName: "nzxt60",
  currentPalette: [],
  activeTheme: localStorage.getItem("kraken-theme") || "dark",
  lastHistoryItems: []
};
