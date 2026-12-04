function drawDeathScreen() {
    background(220);
    fill(0, 0, 0);
    textSize(50);
    text("You Died!", width / 2, 100);
    textSize(30);
    text("Time Elapsed: " + secs + " seconds", width / 5, 200);
    text("Enemies Killed: " + enemiesKilled, width / 5, 250);
    text("Gold Owned: " + player.gold, width / 5, 300);
    text("Floors Cleared: " + floorsCleared, width / 5, 350);
    OptionsButton.hide();



}

function captureTime() {
    let elapsed = millis() - startTime; // ms since start
    let seconds = floor(elapsed / 1000);
    return seconds;
}