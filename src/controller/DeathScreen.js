function drawDeathScreen() {
    background(220);
    fill(0, 0, 0);
    textAlign(CENTER, CENTER);
    textSize(50);
    text("You Died!", width / 2, 100);
    textSize(30);
    text("Time Elapsed: " + secs + " seconds", width / 2, 250); //200 / 5
    text("Enemies Killed: " + enemiesKilled, width / 2, 300); //250 / 5
    text("Gold Owned: " + player.gold, width / 2, 350); //300 / 5
    text("Floors Cleared: " + floorsCleared, width / 2, 400); //350 / 5
    OptionsButton.hide();
    inventoryOpen.hide();
    if (save) save.hide();

    
}

function captureTime() {
    let elapsed = millis() - startTime; // ms since start
    let seconds = floor(elapsed / 1000);
    return seconds;
}