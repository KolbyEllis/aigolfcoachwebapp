import { promises as fs } from "node:fs";
import path from "node:path";
import { SessionEntry } from "@/lib/golf";
import { ClubProfile, DEFAULT_CLUBS } from "@/lib/clubs";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "sessions.json");
const BAG_FILE = path.join(DATA_DIR, "bag.json");

async function ensureFile() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, "[]", "utf8");
  }
  try {
    await fs.access(BAG_FILE);
  } catch {
    await fs.writeFile(BAG_FILE, JSON.stringify(DEFAULT_CLUBS, null, 2), "utf8");
  }
}

export async function getSessions(): Promise<SessionEntry[]> {
  await ensureFile();
  const raw = await fs.readFile(DATA_FILE, "utf8");
  const data = JSON.parse(raw) as SessionEntry[];
  return data.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export async function saveSession(entry: SessionEntry): Promise<void> {
  const sessions = await getSessions();
  sessions.push(entry);
  await fs.writeFile(DATA_FILE, JSON.stringify(sessions, null, 2), "utf8");
}

export async function getBag(): Promise<ClubProfile[]> {
  await ensureFile();
  const raw = await fs.readFile(BAG_FILE, "utf8");
  return JSON.parse(raw) as ClubProfile[];
}

export async function saveBag(bag: ClubProfile[]): Promise<void> {
  await ensureFile();
  await fs.writeFile(BAG_FILE, JSON.stringify(bag, null, 2), "utf8");
}
