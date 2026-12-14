function drawDeathScreen() {
    const uiScale = getUIScale();
    background(220);
    fill(0, 0, 0);
    textAlign(CENTER, CENTER);
    textSize(50 * uiScale);
    text("You Died!", width / 2, 100 * uiScale);
    textSize(30 * uiScale);
    text("Time Elapsed: " + secs + " seconds", width / 2, 250 * uiScale);
    text("Enemies Killed: " + enemiesKilled, width / 2, 300 * uiScale);
    text("Gold Owned: " + player.gold, width / 2, 350 * uiScale);
    text("Floors Cleared: " + floorsCleared, width / 2, 400 * uiScale);
    if (save) save.hide();

    
}

function captureTime() {
    let elapsed = millis() - startTime; // ms since start
    let seconds = floor(elapsed / 1000);
    return seconds;
}