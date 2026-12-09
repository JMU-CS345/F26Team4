class CombatController {
  constructor(playerDamage = 20, playerRange = 40) {
    this.playerDamage = playerDamage;
    this.playerRange = playerRange;
  }

  playerAttack(player, enemies, range = this.playerRange) {
    const target = enemies
      .filter((enemy) => enemy.isAlive)
      .map((enemy) => ({
        enemy,
        distance: Math.hypot(
          player.xpos - enemy.xpos,
          player.ypos - enemy.ypos
        )
      }))
      .filter((candidate) => candidate.distance <= range)
      .sort((a, b) => a.distance - b.distance)[0];

    if (!target) return null;

    target.enemy.takeDamage(this.playerDamage);
    return target.enemy;
  }

  enemyAttack(player, enemies, arrows) {
    for (const enemy of enemies) {
      if (!enemy.isAlive) continue;

      if (enemy.skipNextTurn) {
        enemy.skipNextTurn = false;
        continue;
      }

      const dx = player.xpos - enemy.xpos;
      const dy = player.ypos - enemy.ypos;
      const distance = Math.hypot(dx, dy);

      if (enemy.attackType === "ranged") {
        if (distance <= enemy.attackRange && distance > 0) {
          arrows.push({
            x: enemy.xpos,
            y: enemy.ypos,
            vx: (dx / distance) * ARROW_SPEED,
            vy: (dy / distance) * ARROW_SPEED,
            angle: Math.atan2(dy, dx),
            radius: ARROW_RADIUS,
            damage: enemy.attackPower
          });
        }
      } else {
        const meleeRange = player.radius + enemy.radius + 8;
        if (distance <= meleeRange) {
          enemy.attack(player);
        }
      }
    }
  }
}