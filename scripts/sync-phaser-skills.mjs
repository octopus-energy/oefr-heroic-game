// Copies the agent skills shipped in node_modules/phaser/skills into .claude/skills,
// so they always match the installed Phaser version. Run after upgrading Phaser.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const source = "node_modules/phaser/skills";
const target = ".claude/skills";
const isPhaserSkill = (dir) => {
  const file = join(dir, "SKILL.md");
  return existsSync(file) && readFileSync(file, "utf8").includes("phaser-version:");
};

if (!existsSync(source)) {
  console.error(`No skills found in ${source}. Run pnpm install first.`);
  process.exit(1);
}

mkdirSync(target, { recursive: true });

// Remove previously synced Phaser skills so renamed/removed ones don't linger.
for (const name of readdirSync(target)) {
  if (isPhaserSkill(join(target, name))) rmSync(join(target, name), { recursive: true });
}

const synced = readdirSync(source).filter((name) => isPhaserSkill(join(source, name)));
for (const name of synced) cpSync(join(source, name), join(target, name), { recursive: true });

const { version } = JSON.parse(readFileSync("node_modules/phaser/package.json", "utf8"));
console.log(`Synced ${synced.length} Phaser ${version} skills into ${target}`);
