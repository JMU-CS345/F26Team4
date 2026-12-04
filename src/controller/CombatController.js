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
    const target = enemies
      .filter((enemy) => enemy.isAlive)
      .map((enemy) => ({
        enemy,
        distance: Math.hypot(
          player.xpos - enemy.xpos,
          player.ypos - enemy.ypos
        )
      }))
      .filter((candidate) =>
        candidate.distance <= player.radius + candidate.enemy.radius + 8
      )
      .sort((a, b) => a.distance - b.distance)[0];

    if (!target) return null;

    target.enemy.attack(player);
    return target.enemy;
  }
}