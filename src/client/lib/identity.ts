const TOKEN_KEY = "half-awake:token";
const NAME_KEY = "half-awake:name";

// Used when the browser will not let us store anything, for example in some private windows.
const memory = new Map<string, string>();

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

function write(key: string, value: string): void {
  memory.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Kept in memory for this visit.
  }
}

/** A secret that lets this browser take its seat again after a reload. */
export function getToken(): string {
  let token = read(TOKEN_KEY) ?? memory.get(TOKEN_KEY);
  if (token === undefined || token === "") {
    token = crypto.randomUUID();
    write(TOKEN_KEY, token);
  }
  return token;
}

export const getName = (): string => read(NAME_KEY) ?? "";

export const saveName = (name: string): void => write(NAME_KEY, name.trim());

let guestName: string | null = null;

/** A name to use for one visit without saving it, such as "You" in a demo game. */
export const setGuestName = (name: string): void => {
  guestName = name;
};

export const takeGuestName = (): string | null => {
  const name = guestName;
  guestName = null;
  return name;
};
