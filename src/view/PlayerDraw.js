class PlayerView {
  draw(player) {
    push();
    stroke(255);
    strokeWeight(3);
    fill(0, 220, 255);
    circle(player.xpos, player.ypos, player.radius * 2 + 8);
    noStroke();
    fill(255);
    circle(player.xpos, player.ypos, 6);
    pop();
  }
}
