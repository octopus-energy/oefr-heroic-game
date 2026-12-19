import { expect, it, vi } from "vitest";
import type { Enemy } from "../enemy";
import { companionHit } from "./hit";

it.each([1, 3])("prevents a dash and bite from instantly killing a %i HP enemy", (hpMax) => {
  const enemy = { hpMax, hp: hpMax } as Enemy;
  const time = { now: 100 };
  const hitEnemy = vi.fn((e: Enemy, damage: number) => {
    e.hp -= damage;
  });
  const f = { time, hitEnemy };

  companionHit(f, enemy, 4);
  companionHit(f, enemy, 2);
  expect(hitEnemy).toHaveBeenCalledOnce();
  expect(enemy.hp).toBe(hpMax / 2);

  time.now += 420;
  companionHit(f, enemy, 4);
  expect(enemy.hp).toBe(0);
});
