class CombatController {
  constructor(playerDamage = 20) {
    this.playerDamage = playerDamage;
  }

  playerAttack(player, enemies, damage = this.playerDamage) {
    const target = enemies
      .filter((enemy) => enemy.isAlive)
      .map((enemy) => ({
        enemy,
        distance: Math.hypot(
          player.xpos - enemy.xpos,
          player.ypos - enemy.ypos
        )
      }))
      .sort((a, b) => a.distance - b.distance)[0];

    if (!target) return null;

    target.enemy.takeDamage(damage);
    return target.enemy;
  }
}