export const DEFAULT_SETTINGS = {
  theme: "light",
  compact: false,
  accent: "#5b7c99",
  activeCharacterId: null,
  editMode: false
};

export const EMPTY_PERSISTENT_DATA = {
  characters: [],
  results: [],
  notes: [],
  settings: { ...DEFAULT_SETTINGS }
};

export const EMPTY_TEMP_DATA = {
  battle: {
    active: false,
    round: 1,
    hp: 0,
    maxHp: 0,
    status: "",
    note: "",
    logs: []
  },
  ssDraft: {
    title: "",
    body: "",
    updatedAt: null
  }
};
