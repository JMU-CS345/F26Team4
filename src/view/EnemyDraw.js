class EnemyView {
  draw(enemy) {
    if (!enemy.isAlive) return;

    push();
    noStroke();

    if (enemy.enemyClass === "goblin") {
      this.drawGoblin(enemy);
    } else {
      this.drawOtherEnemy(enemy);
    }

    this.drawHealthBar(enemy);
    pop();
  }

  drawGoblin(enemy) {
    const x = enemy.xpos;
    const y = enemy.ypos;

    // Shadow
    fill(20, 20, 20, 100);
    ellipse(x, y + 13, 30, 9);

    // Feet
    fill(65, 43, 30);
    ellipse(x - 6, y + 10, 10, 6);
    ellipse(x + 6, y + 10, 10, 6);

    // Tunic and belt
    fill(115, 65, 35);
    rect(x - 9, y - 1, 18, 13, 3);
    fill(220, 180, 65);
    rect(x - 9, y + 5, 18, 3);

    // Arms
    fill(65, 155, 55);
    ellipse(x - 11, y + 2, 7, 13);
    ellipse(x + 11, y + 2, 7, 13);

    // Pointed ears
    fill(65, 155, 55);
    triangle(x - 8, y - 12, x - 19, y - 19, x - 14, y - 7);
    triangle(x + 8, y - 12, x + 19, y - 19, x + 14, y - 7);

    // Head
    ellipse(x, y - 8, 23, 21);

    // Eyes
    fill(255, 240, 180);
    ellipse(x - 5, y - 9, 6, 7);
    ellipse(x + 5, y - 9, 6, 7);

    fill(25);
    ellipse(x - 4, y - 9, 2, 4);
    ellipse(x + 4, y - 9, 2, 4);

    // Nose
    fill(45, 115, 40);
    triangle(x - 2, y - 5, x + 2, y - 5, x, y - 1);
  }

  drawOtherEnemy(enemy) {
    const colors = {
      skeleton: [220, 220, 200],
      "evil-mage": [200, 50, 50],
      ghost: [150, 150, 230]
    };

    const enemyColor = colors[enemy.enemyClass] || [200, 50, 50];
    fill(enemyColor[0], enemyColor[1], enemyColor[2]);
    circle(enemy.xpos, enemy.ypos, enemy.radius * 2);
  }

  drawHealthBar(enemy) {
    const barWidth = 36;
    const barHeight = 5;
    const healthRatio = enemy.maxHealth > 0
      ? constrain(enemy.health / enemy.maxHealth, 0, 1)
      : 0;
    const barX = enemy.xpos - barWidth / 2;
    const barY = enemy.ypos - enemy.radius - 13;

    fill(50);
    rect(barX, barY, barWidth, barHeight);

    fill(40, 220, 70);
    rect(barX, barY, barWidth * healthRatio, barHeight);
  }
}