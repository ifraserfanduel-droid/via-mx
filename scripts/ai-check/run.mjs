/**
 * Asks an assistant ten everyday questions and checks what it did to the map. See docs/ai-check.md.
 *   node scripts/ai-check/run.mjs claude            runs Claude Code against a local demo server
 *   node scripts/ai-check/run.mjs manual chatgpt    you paste each question; the map is compared afterwards
 */
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";

import { diffMaps, promptFor, QUESTIONS, score } from "./questions.mjs";

const [mode, name = "claude"] = process.argv.slice(2);
const base = (process.env.BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const only = process.env.ONLY?.split(",");
const questions = QUESTIONS.filter((question) => !only || only.includes(question.id));

async function callTool(key, tool, args = {}) {
  const response = await fetch(`${base}/api/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${key}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: tool, arguments: args } }),
  });
  if (!response.ok) throw new Error(`${tool} failed with ${response.status}`);
  const { result, error } = await response.json();
  if (error || result.isError) throw new Error(`${tool}: ${error?.message ?? result.content[0].text}`);
  return JSON.parse(result.content[0].text);
}

async function demoKey() {
  const key = (await (await fetch(base)).text()).match(/data-demo-key="([^"]+)"/)?.[1];
  if (!key) throw new Error("Claude mode adds and changes places, so it only runs against a local demo server.");
  return key;
}

const FOOD = new Set(["restaurant", "pub", "bar", "coffee", "cafe", "wine-bar", "vegan"]);

async function pickMap(key, title) {
  const maps = await callTool(key, "list_maps");
  const map = maps.find((item) => item.title === title) ?? (title ? null : maps.find((item) => item.kind === "hometown"));
  if (!map) throw new Error(`No map called "${title}". Yours are: ${maps.map((item) => item.title).join(", ")}`);
  const snapshot = await callTool(key, "get_map", { map_id: map.id });
  const saved = snapshot.places.find((place) => place.tags.some((tag) => FOOD.has(tag)));
  if (!saved) throw new Error("Save one restaurant, cafe, or bar on that map first.");
  return { map, saved, snapshot };
}

function askClaude(prompt, key, folder) {
  const config = JSON.stringify({ mcpServers: { via: { type: "http", url: `${base}/api/mcp`, headers: { Authorization: `Bearer ${key}` } } } });
  const args = ["-p", prompt, "--output-format", "stream-json", "--verbose", "--no-session-persistence", "--strict-mcp-config", "--mcp-config", config, "--tools", "ToolSearch,WebSearch", "--allowedTools", "mcp__via,WebSearch", "--setting-sources", ""];
  if (process.env.MODEL) args.push("--model", process.env.MODEL);
  return new Promise((resolve, reject) => {
    const child = spawn("claude", args, { cwd: folder, stdio: ["ignore", "pipe", "inherit"], timeout: 240_000 });
    let out = "";
    child.stdout.on("data", (chunk) => (out += chunk));
    child.on("error", reject);
    child.on("close", () => {
      const lines = out.split("\n").flatMap((line) => {
        try {
          return [JSON.parse(line)];
        } catch {
          return [];
        }
      });
      const uses = lines.flatMap((line) => (line.type === "assistant" ? line.message.content.filter((part) => part.type === "tool_use") : []));
      resolve({
        calls: uses.filter((use) => use.name.startsWith("mcp__via__")).map((use) => use.name.slice("mcp__via__".length)),
        answer: lines.find((line) => line.type === "result")?.result ?? "",
      });
    });
  });
}

async function save(rows) {
  await mkdir(".data/ai-check", { recursive: true });
  const file = path.join(".data/ai-check", `${name.replace(/[^\w-]/g, "")}-${new Date().toISOString().slice(0, 16).replace(":", "")}.json`);
  await writeFile(file, JSON.stringify(rows, null, 2));
  console.log(`\n${name}: ${rows.filter((row) => row.problems.length === 0).length} of ${rows.length} passed. Answers are in ${file}`);
}

function report(row) {
  console.log(`${row.problems.length === 0 ? "pass" : "FAIL"}  ${row.id}${row.problems.length ? `: ${row.problems.join("; ")}` : ""}`);
}

async function runClaude() {
  const key = await demoKey();
  const title = process.env.MAP;
  const folder = await mkdtemp(path.join(tmpdir(), "ai-check-"));
  const rows = [];
  try {
    // One at a time, because each answer is judged by what changed on the map.
    for (const question of questions) {
      const { map, saved, snapshot } = await pickMap(key, title);
      const prompt = promptFor(question, map.title, saved.name);
      const { calls, answer } = await askClaude(prompt, key, folder);
      const after = await callTool(key, "get_map", { map_id: map.id });
      const row = { id: question.id, prompt, problems: score(question, diffMaps(snapshot, after), calls), calls, answer, look: question.look };
      if (!answer) row.problems.push("gave no written answer");
      rows.push(row);
      report(row);
    }
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
  await save(rows);
}

async function runManual() {
  const key = process.env.VIA_MX_KEY;
  if (!key || !process.env.MAP) throw new Error("Set VIA_MX_KEY to an API key and MAP to the title of a spare map. Answers can change that map.");
  const input = createInterface({ input: process.stdin, output: process.stdout });
  const rows = [];
  for (const question of questions) {
    const { map, saved, snapshot } = await pickMap(key, process.env.MAP);
    const prompt = promptFor(question, map.title, saved.name);
    console.log(`\nStart a new chat in ${name} and paste:\n\n  ${prompt}\n`);
    await input.question("Press Enter when it has finished answering. ");
    const after = await callTool(key, "get_map", { map_id: map.id });
    const row = { id: question.id, prompt, problems: score(question, diffMaps(snapshot, after), null), look: question.look };
    const good = await input.question(`Was the answer right? ${question.look} [y/n] `);
    if (!/^y/i.test(good.trim())) row.problems.push("the written answer was wrong");
    rows.push(row);
    report(row);
  }
  input.close();
  await save(rows);
}

if (mode === "claude") await runClaude();
else if (mode === "manual" && process.argv[3]) await runManual();
else {
  console.error("Usage: run.mjs claude | run.mjs manual <chatgpt|gemini|grok|claude>");
  process.exitCode = 1;
}
