class CombatController {
  constructor(playerDamage = 20, playerRange = 40) {
    this.playerDamage = playerDamage;
    this.playerRange = playerRange;
  }

  playerAttack(player, enemies) {
    const target = enemies
      .filter((enemy) => enemy.isAlive)
      .map((enemy) => ({
        enemy,
        distance: Math.hypot(
          player.xpos - enemy.xpos,
          player.ypos - enemy.ypos
        )
      }))
      .filter((candidate) => candidate.distance <= this.playerRange)
      .sort((a, b) => a.distance - b.distance)[0];

    if (!target) return null;

    target.enemy.takeDamage(this.playerDamage);
    return target.enemy;
  }

  enemyAttack(player, enemies) {
  let attacked = false;

  for (const enemy of enemies) {
    if (!enemy.isAlive) continue;

    const distance = Math.hypot(
      player.xpos - enemy.xpos,
      player.ypos - enemy.ypos
    );
    const attackRange = player.radius + enemy.radius + 8;

    if (distance <= attackRange) {
      enemy.attack(player);
      attacked = true;
    }
  }

  return attacked;
}
}