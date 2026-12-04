class EnemyView {
  draw(enemy) {
    if (!enemy.isAlive) return;

    const colors = {
      goblin: [50, 180, 70],
      skeleton: [220, 220, 200],
      "evil-mage": [200, 50, 50],
      ghost: [150, 150, 230]
    };

    const enemyColor = colors[enemy.enemyClass] || [200, 50, 50];
    const barWidth = 36;
    const barHeight = 5;
    const healthRatio = enemy.maxHealth > 0
      ? constrain(enemy.health / enemy.maxHealth, 0, 1)
      : 0;
    const barX = enemy.xpos - barWidth / 2;
    const barY = enemy.ypos - enemy.radius - 10;

    push();
    noStroke();

    // Draw the enemy.
    fill(enemyColor[0], enemyColor[1], enemyColor[2]);
    circle(enemy.xpos, enemy.ypos, enemy.radius * 2);

    // Draw the health bar background, then its remaining health.
    fill(50);
    rect(barX, barY, barWidth, barHeight);
    fill(40, 220, 70);
    rect(barX, barY, barWidth * healthRatio, barHeight);

    pop();
  }
}