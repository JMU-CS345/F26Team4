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

function formatVictoryTime(totalSeconds) {
    const safeSeconds = Math.max(0, Math.floor(totalSeconds || 0));
    const minutes = Math.floor(safeSeconds / 60);
    const seconds = safeSeconds % 60;
    if (minutes > 0) {
        return `${minutes}:${String(seconds).padStart(2, "0")}`;
    }
    return `${seconds}s`;
}

function drawVictoryScreen() {
    const uiScale = getUIScale();
    const stats = victoryStats || {};
    const mageNames = {
        fire: "Fire Mage",
        ice: "Ice Mage",
        mind: "Mind Mage"
    };
    const mageName = mageNames[stats.mageClass] || "Mage";
    const lines = [
        `Time to Clear: ${formatVictoryTime(stats.timeSeconds)}`,
        `Mage: ${mageName}`,
        `Enemies Defeated: ${stats.enemiesDefeated || 0}`,
        `Damage Dealt: ${stats.damageDealt || 0}`,
        `Damage Taken: ${stats.damageTaken || 0}`,
        `Turns Taken: ${stats.turnsTaken || 0}`,
        `Potions Used: ${stats.potionsUsed || 0}`,
        `Rooms Explored: ${stats.roomsExplored || 0}`,
        `Gold: ${stats.gold || 0}`
    ];

    push();
    background(24, 14, 34);
    rectMode(CENTER);
    noFill();
    stroke(255, 226, 130);
    strokeWeight(3 * uiScale);
    rect(width / 2, height / 2, width * 0.74, height * 0.86, 10 * uiScale);

    noStroke();
    textAlign(CENTER, CENTER);
    fill(255, 226, 130);
    textSize(34 * uiScale);
    text("VICTORY!", width / 2, height * 0.13);
    fill(255);
    textSize(11 * uiScale);
    text("The Dragon has been defeated!", width / 2, height * 0.21);

    textSize(10.5 * uiScale);
    fill(220, 230, 240);
    const lineGap = 30 * uiScale;
    let y = height * 0.31;
    for (const line of lines) {
        text(line, width / 2, y);
        y += lineGap;
    }
    pop();
}