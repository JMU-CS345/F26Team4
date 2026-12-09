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

    if (enemy.burnTurns > 0) {
      this.drawBurningEffect(enemy);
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
    if (enemy.enemyClass === "skeleton") {
      this.drawSkeleton(enemy);
      return;
    }

    const colors = {
      "evil-mage": [200, 50, 50],
      ghost: [150, 150, 230]
    };

    const enemyColor = colors[enemy.enemyClass] || [200, 50, 50];
    fill(enemyColor[0], enemyColor[1], enemyColor[2]);
    circle(enemy.xpos, enemy.ypos, enemy.radius * 2);
  }

  drawSkeleton(enemy) {
    const x = enemy.xpos;
    const y = enemy.ypos;

    // Shadow
    fill(20, 20, 20, 100);
    ellipse(x, y + 13, 30, 8);

    // Bow behind the skeleton
    push();
    noFill();
    stroke(120, 75, 35);
    strokeWeight(3);
    arc(x + 15, y, 20, 32, -HALF_PI, HALF_PI);
    stroke(220, 205, 165);
    strokeWeight(1);
    line(x + 15, y - 16, x + 15, y + 16);
    pop();
    noStroke();

    // Legs
    stroke(225, 220, 195);
    strokeWeight(4);
    line(x - 4, y + 5, x - 7, y + 13);
    line(x + 4, y + 5, x + 7, y + 13);
    noStroke();

    // Rib cage and spine
    fill(225, 220, 195);
    rect(x - 7, y - 5, 14, 14, 4);
    fill(95, 80, 65);
    rect(x - 4, y - 3, 8, 2, 1);
    rect(x - 5, y + 1, 10, 2, 1);
    rect(x - 4, y + 5, 8, 2, 1);

    // Arms
    stroke(225, 220, 195);
    strokeWeight(4);
    line(x - 7, y - 2, x - 13, y + 3);
    line(x + 7, y - 2, x + 13, y + 1);
    noStroke();

    // Skull
    fill(235, 230, 205);
    ellipse(x, y - 11, 19, 17);
    rect(x - 6, y - 8, 12, 7, 2);

    // Eye sockets and nose
    fill(55, 45, 40);
    ellipse(x - 4, y - 12, 5, 6);
    ellipse(x + 4, y - 12, 5, 6);
    triangle(x - 2, y - 6, x + 2, y - 6, x, y - 3);
  }

  drawArrow(arrow) {
    const speed = Math.hypot(arrow.vx, arrow.vy);
    if (speed === 0) return;

    const directionX = arrow.vx / speed;
    const directionY = arrow.vy / speed;
    const perpendicularX = -directionY;
    const perpendicularY = directionX;

    const tailX = arrow.x - directionX * 10;
    const tailY = arrow.y - directionY * 10;
    const tipX = arrow.x + directionX * 13;
    const tipY = arrow.y + directionY * 13;
    const baseX = arrow.x + directionX * 5;
    const baseY = arrow.y + directionY * 5;

    push();

    stroke(90, 55, 25);
    strokeWeight(3);
    line(tailX, tailY, baseX, baseY);

    fill(220, 220, 200);
    noStroke();
    triangle(
      tipX,
      tipY,
      baseX + perpendicularX * 4,
      baseY + perpendicularY * 4,
      baseX - perpendicularX * 4,
      baseY - perpendicularY * 4
    );

    pop();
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

  drawBurningEffect(enemy) {
    const x = enemy.xpos;
    const y = enemy.ypos;
    const flameOffsets = [-13, -7, 0, 7, 13];

    push();
    noStroke();

    // Warm glow around the burning enemy.
    fill(255, 90, 0, 65);
    ellipse(x, y, 42, 42);

    for (let index = 0; index < flameOffsets.length; index += 1) {
      const flicker = Math.sin(frameCount * 0.35 + index * 1.8);
      const flameX = x + flameOffsets[index];
      const flameBaseY = y + 12;
      const flameHeight = 12 + (flicker + 1) * 4;

      // Outer orange flame.
      fill(255, 95 + index * 8, 0, 230);
      triangle(
        flameX, flameBaseY - flameHeight,
        flameX - 5, flameBaseY,
        flameX + 5, flameBaseY
      );

      // Bright inner flame.
      fill(255, 220, 55, 235);
      triangle(
        flameX, flameBaseY - flameHeight * 0.55,
        flameX - 2.5, flameBaseY,
        flameX + 2.5, flameBaseY
      );
    }

    pop();
  }
}